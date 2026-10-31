import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DRIZZLE_DATABASE, FileService, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { and, desc, eq } from 'drizzle-orm';
import { garmentActivity, garmentAsset, garmentCollection, garmentLibrarySettings, garmentStyle } from '@server/database/schema';
import { REQUIRED_KINDS } from '@shared/api.interface';
import type { ActivityList, ActivityQuery, CollectionInput, LibraryCollection, LibrarySettings, RequiredKind, WorkspaceOverview } from '@shared/api.interface';
import { IMAGE_EXTENSIONS, PHOTO_KINDS, inSystemCollection, missingKinds } from '@shared/library-domain';

@Injectable()
export class WorkspaceService {
  private readonly logger=new Logger(WorkspaceService.name);
  constructor(@Inject(DRIZZLE_DATABASE) private readonly db:PostgresJsDatabase,@Inject(FileService) private readonly files:FileService){}

  async settings(userId:string):Promise<LibrarySettings>{
    const [row]=await this.db.select().from(garmentLibrarySettings).where(eq(garmentLibrarySettings.createdBy,userId)).limit(1);
    const kinds=row?.requiredKinds.split(',').filter((v):v is RequiredKind=>(REQUIRED_KINDS as readonly string[]).includes(v));
    return {name:row?.name||'服装资料中心',description:row?.description??'成衣实拍、版型原件与尺寸工艺，按款号统一归档',requiredKinds:kinds?.length?kinds:[...REQUIRED_KINDS]};
  }
  async saveSettings(userId:string,input:{name:string;description:string;requiredKinds:string[]}):Promise<LibrarySettings>{
    if(!input.name.trim())throw new BadRequestException('请填写资料库名称');
    if(!input.requiredKinds.length||input.requiredKinds.some((v)=>!(REQUIRED_KINDS as readonly string[]).includes(v)))throw new BadRequestException('齐套规则不正确');
    const [row]=await this.db.select().from(garmentLibrarySettings).where(eq(garmentLibrarySettings.createdBy,userId)).limit(1);
    const data={name:input.name.trim(),description:input.description.trim(),requiredKinds:[...new Set(input.requiredKinds)].join(','),updatedBy:userId,updatedAt:new Date()};
    if(row)await this.db.update(garmentLibrarySettings).set(data).where(and(eq(garmentLibrarySettings.id,row.id),eq(garmentLibrarySettings.createdBy,userId)));
    else await this.db.insert(garmentLibrarySettings).values({...data,createdBy:userId}).onConflictDoNothing();
    await this.record(userId,null,'settings','更新了资料库设置和齐套规则');
    return this.settings(userId);
  }
  async collection(userId:string,id:string){
    if(!/^[0-9a-f-]{36}$/iu.test(id))throw new BadRequestException('资料集编号无效');
    const [row]=await this.db.select().from(garmentCollection).where(and(eq(garmentCollection.id,id),eq(garmentCollection.createdBy,userId))).limit(1);
    if(!row)throw new NotFoundException('资料集不存在或无权访问');return row;
  }
  async saveCollection(userId:string,id:string|undefined,input:CollectionInput):Promise<{id:string}>{
    if(!input.name.trim())throw new BadRequestException('请填写资料集名称');
    if(id)await this.collection(userId,id);
    const data={name:input.name.trim(),category:input.category.trim(),brand:input.brand.trim(),season:input.season.trim(),gender:input.gender.trim(),updatedBy:userId,updatedAt:new Date()};
    const rows=id?await this.db.update(garmentCollection).set(data).where(and(eq(garmentCollection.id,id),eq(garmentCollection.createdBy,userId))).returning({id:garmentCollection.id}):await this.db.insert(garmentCollection).values({...data,createdBy:userId}).returning({id:garmentCollection.id});
    await this.record(userId,null,'collection',`${id?'更新':'新建'}资料集：${data.name}`);return rows[0];
  }
  async record(userId:string,styleId:string|null,action:string,message:string):Promise<void>{
    try{await this.db.insert(garmentActivity).values({styleId,action,message:message.slice(0,500),createdBy:userId,updatedBy:userId});}
    catch(error){this.logger.error('业务操作已保存，但更新记录写入失败',error instanceof Error?error.stack:String(error));}
  }
  async activities(userId:string,query:ActivityQuery):Promise<ActivityList>{
    if(query.styleId){const [style]=await this.db.select({id:garmentStyle.id}).from(garmentStyle).where(and(eq(garmentStyle.id,query.styleId),eq(garmentStyle.createdBy,userId))).limit(1);if(!style)throw new NotFoundException('款式不存在或无权访问');}
    const page=query.page||1;
    const rows=await this.db.select({id:garmentActivity.id,styleId:garmentActivity.styleId,styleCode:garmentStyle.code,action:garmentActivity.action,message:garmentActivity.message,createdAt:garmentActivity.createdAt})
      .from(garmentActivity).leftJoin(garmentStyle,and(eq(garmentActivity.styleId,garmentStyle.id),eq(garmentStyle.createdBy,userId)))
      .where(and(eq(garmentActivity.createdBy,userId),query.styleId?eq(garmentActivity.styleId,query.styleId):undefined)).orderBy(desc(garmentActivity.createdAt),desc(garmentActivity.id)).limit(31).offset((page-1)*30);
    return {items:rows.slice(0,30).map((r)=>({...r,styleCode:r.styleCode||'',createdAt:r.createdAt.toISOString()})),hasMore:rows.length>30,page};
  }
  async overview(userId:string):Promise<WorkspaceOverview>{
    const [settings,styles,assets,collections]=await Promise.all([
      this.settings(userId),
      this.db.select({id:garmentStyle.id,category:garmentStyle.category,brand:garmentStyle.brand,season:garmentStyle.season,gender:garmentStyle.gender,status:garmentStyle.status,coverAssetId:garmentStyle.coverAssetId,updatedAt:garmentStyle.updatedAt}).from(garmentStyle).where(eq(garmentStyle.createdBy,userId)).orderBy(desc(garmentStyle.updatedAt)),
      this.db.select({id:garmentAsset.id,styleId:garmentAsset.styleId,kind:garmentAsset.kind,extension:garmentAsset.extension,storage:garmentAsset.storage,filePath:garmentAsset.filePath,bucketId:garmentAsset.bucketId}).from(garmentAsset).where(eq(garmentAsset.createdBy,userId)).orderBy(desc(garmentAsset.createdAt)),
      this.db.select().from(garmentCollection).where(eq(garmentCollection.createdBy,userId)).orderBy(desc(garmentCollection.createdAt)),
    ]);
    const active=styles.filter((s)=>s.status!=='archived');
    const byStyle=new Map<string,typeof assets>();
    for(const asset of assets){const values=byStyle.get(asset.styleId)||[];values.push(asset);byStyle.set(asset.styleId,values);}
    const complete=active.filter((s)=>!missingKinds(byStyle.get(s.id)||[],settings.requiredKinds).length).length;
    const ids=new Set(active.map((s)=>s.id));
    const visibleAssets=assets.filter((a)=>ids.has(a.styleId));
    const definitions=[...[
      {id:'tops',name:'上衣资料',category:'',brand:'',season:'',gender:'',system:true},
      {id:'bottoms',name:'裤裙资料',category:'',brand:'',season:'',gender:'',system:true},
      {id:'other',name:'其他资料',category:'',brand:'',season:'',gender:'',system:true},
    ],...collections.map((c)=>({id:c.id,name:c.name,category:c.category,brand:c.brand,season:c.season,gender:c.gender,system:false}))];
    const results:LibraryCollection[]=await Promise.all(definitions.map(async(c)=>{
      const matches=active.filter((s)=>c.system?inSystemCollection(s.category,c.id):(!c.category||s.category===c.category)&&(!c.brand||s.brand===c.brand)&&(!c.season||s.season===c.season)&&(!c.gender||s.gender===c.gender));
      const matchedIds=new Set(matches.map((s)=>s.id));
      const cover=visibleAssets.find((a)=>matchedIds.has(a.styleId)&&a.storage==='app'&&IMAGE_EXTENSIONS.includes(a.extension)&&PHOTO_KINDS.includes(a.kind));
      let coverUrl:string|null=null;
      if(cover){try{coverUrl=await this.files.from(cover.bucketId).createSignedUrl(cover.filePath,3600);}catch(e){this.logger.warn(`资料集封面暂不可用：${String(e)}`);}}
      return {...c,count:matches.length,coverUrl};
    }));
    return {settings,totals:{styles:active.length,images:visibleAssets.filter((a)=>IMAGE_EXTENSIONS.includes(a.extension)).length,prj:visibleAssets.filter((a)=>a.extension==='prj').length,complete,incomplete:active.length-complete,archived:styles.length-active.length},collections:[...results.filter((c)=>!c.system),...results.filter((c)=>c.system)],updatedAt:styles[0]?.updatedAt.toISOString()||null};
  }
}

import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DRIZZLE_DATABASE, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { and, asc, count, desc, eq, ne } from 'drizzle-orm';
import { garmentActivity, garmentAsset, garmentCollection, garmentLibrarySettings, garmentStyle } from '@server/database/schema';
import { REQUIRED_KINDS, isDataKind } from '@shared/api.interface';
import type { ActivityList, ActivityQuery, CollectionInput, LibraryCollection, LibrarySettings, RequiredKind, WorkspaceOverview } from '@shared/api.interface';
import { IMAGE_EXTENSIONS, PHOTO_KINDS, inSystemCollection, missingKinds, matchesCollection } from '@shared/library-domain';
import { AssetUrlService } from './asset-url.service';

@Injectable()
export class WorkspaceService {
  private readonly logger=new Logger(WorkspaceService.name);
  constructor(
    @Inject(DRIZZLE_DATABASE) private readonly db:PostgresJsDatabase,
    private readonly assetUrls:AssetUrlService,
  ){}

  async settings(_userId:string):Promise<LibrarySettings>{
    const [row]=await this.db.select().from(garmentLibrarySettings)
      .orderBy(asc(garmentLibrarySettings.createdAt)).limit(1);
    const kinds=row?.requiredKinds.split(',').filter((v):v is RequiredKind=>(REQUIRED_KINDS as readonly string[]).includes(v));
    return {name:row?.name||'服装资料中心',description:row?.description??'成衣实拍、版型原件与尺寸工艺，按款号统一归档',requiredKinds:kinds?.length?kinds:[...REQUIRED_KINDS]};
  }
  async saveSettings(userId:string,input:{name:string;description:string;requiredKinds:string[]}):Promise<LibrarySettings>{
    if(!input.name.trim())throw new BadRequestException('请填写资料库名称');
    if(!input.requiredKinds.length||input.requiredKinds.some((v)=>!(REQUIRED_KINDS as readonly string[]).includes(v)))throw new BadRequestException('齐套规则不正确');
    const [row]=await this.db.select().from(garmentLibrarySettings)
      .orderBy(asc(garmentLibrarySettings.createdAt)).limit(1);
    const data={name:input.name.trim(),description:input.description.trim(),requiredKinds:[...new Set(input.requiredKinds)].join(','),updatedBy:userId,updatedAt:new Date()};
    if(row)await this.db.update(garmentLibrarySettings).set(data).where(eq(garmentLibrarySettings.id,row.id));
    else await this.db.insert(garmentLibrarySettings).values({...data,createdBy:userId}).onConflictDoNothing();
    await this.record(userId,null,'settings','更新了资料库设置和齐套规则');
    return this.settings(userId);
  }
  async collection(_userId:string,id:string){
    if(!/^[0-9a-f-]{36}$/iu.test(id))throw new BadRequestException('资料集编号无效');
    const [row]=await this.db.select().from(garmentCollection).where(eq(garmentCollection.id,id)).limit(1);
    if(!row)throw new NotFoundException('资料集不存在');return row;
  }
  async saveCollection(userId:string,id:string|undefined,input:CollectionInput):Promise<{id:string}>{
    if(!input.name.trim())throw new BadRequestException('请填写资料集名称');
    if(id)await this.collection(userId,id);
    const data={name:input.name.trim(),category:input.category.trim(),brand:input.brand.trim(),season:input.season.trim(),gender:input.gender.trim(),dataKind:input.dataKind||null,importBatch:input.importBatch?.trim()||null,updatedBy:userId,updatedAt:new Date()};
    const rows=id?await this.db.update(garmentCollection).set(data).where(eq(garmentCollection.id,id)).returning({id:garmentCollection.id}):await this.db.insert(garmentCollection).values({...data,createdBy:userId}).returning({id:garmentCollection.id});
    await this.record(userId,null,'collection',`${id?'更新':'新建'}资料集：${data.name}`);return rows[0];
  }
  async record(userId:string,styleId:string|null,action:string,message:string):Promise<void>{
    try{await this.db.insert(garmentActivity).values({styleId,action,message:message.slice(0,500),createdBy:userId,updatedBy:userId});}
    catch(error){this.logger.error('业务操作已保存，但更新记录写入失败',error instanceof Error?error.stack:String(error));}
  }
  async activities(userId:string,query:ActivityQuery):Promise<ActivityList>{
    if(query.styleId){const [style]=await this.db.select({id:garmentStyle.id}).from(garmentStyle).where(eq(garmentStyle.id,query.styleId)).limit(1);if(!style)throw new NotFoundException('款式不存在');}
    const page=query.page||1;
    const rows=await this.db.select({id:garmentActivity.id,styleId:garmentActivity.styleId,styleCode:garmentStyle.code,action:garmentActivity.action,message:garmentActivity.message,createdBy:garmentActivity.createdBy,createdAt:garmentActivity.createdAt})
      .from(garmentActivity).leftJoin(garmentStyle,eq(garmentActivity.styleId,garmentStyle.id))
      .where(query.styleId?eq(garmentActivity.styleId,query.styleId):undefined).orderBy(desc(garmentActivity.createdAt),desc(garmentActivity.id)).limit(31).offset((page-1)*30);
    return {items:rows.slice(0,30).map((r)=>({...r,styleCode:r.styleCode||'',createdBy:r.createdBy||'',createdAt:r.createdAt.toISOString()})),hasMore:rows.length>30,page};
  }
  async overview(userId:string):Promise<WorkspaceOverview>{
    const [settings,styles,assets,collections,archivedRows]=await Promise.all([
      this.settings(userId),
      this.db.select({id:garmentStyle.id,category:garmentStyle.category,brand:garmentStyle.brand,season:garmentStyle.season,gender:garmentStyle.gender,dataKind:garmentStyle.dataKind,importBatch:garmentStyle.importBatch,status:garmentStyle.status,coverAssetId:garmentStyle.coverAssetId,updatedAt:garmentStyle.updatedAt}).from(garmentStyle).where(ne(garmentStyle.status,'archived')).orderBy(desc(garmentStyle.updatedAt)),
      this.db.select({id:garmentAsset.id,styleId:garmentAsset.styleId,kind:garmentAsset.kind,extension:garmentAsset.extension,storage:garmentAsset.storage,filePath:garmentAsset.filePath,bucketId:garmentAsset.bucketId}).from(garmentAsset).innerJoin(garmentStyle,eq(garmentAsset.styleId,garmentStyle.id)).where(ne(garmentStyle.status,'archived')).orderBy(desc(garmentAsset.createdAt)),
      this.db.select().from(garmentCollection).orderBy(desc(garmentCollection.createdAt)),
      this.db.select({total:count()}).from(garmentStyle).where(eq(garmentStyle.status,'archived')),
    ]);
    const active=styles;
    const byStyle=new Map<string,typeof assets>();
    for(const asset of assets){const values=byStyle.get(asset.styleId)||[];values.push(asset);byStyle.set(asset.styleId,values);}
    const complete=active.filter((s)=>!missingKinds(byStyle.get(s.id)||[],settings.requiredKinds).length).length;
    const ids=new Set(active.map((s)=>s.id));
    const visibleAssets=assets.filter((a)=>ids.has(a.styleId));
    const definitions=[...[
      {id:'tops',name:'上衣资料',category:'',brand:'',season:'',gender:'',dataKind:'',importBatch:'',system:true},
      {id:'bottoms',name:'裤裙资料',category:'',brand:'',season:'',gender:'',dataKind:'',importBatch:'',system:true},
      {id:'other',name:'其他资料',category:'',brand:'',season:'',gender:'',dataKind:'',importBatch:'',system:true},
    ],...collections.map((c)=>({id:c.id,name:c.name,category:c.category,brand:c.brand,season:c.season,gender:c.gender,dataKind:c.dataKind,importBatch:c.importBatch,system:false}))];
    const results:LibraryCollection[]=await Promise.all(definitions.map(async(c)=>{
      const matches=active.filter((s)=>c.system?inSystemCollection(s.category,c.id):matchesCollection(s,c));
      const matchedIds=new Set(matches.map((s)=>s.id));
      const cover=visibleAssets.find((a)=>matchedIds.has(a.styleId)&&a.storage==='app'&&IMAGE_EXTENSIONS.includes(a.extension)&&PHOTO_KINDS.includes(a.kind));
      let coverUrl:string|null=null;
      if(cover){try{coverUrl=await this.assetUrls.resolve(cover.bucketId,cover.filePath,3600);}catch(e){this.logger.warn(`资料集封面暂不可用：${String(e)}`);}}
      return {...c,dataKind:isDataKind(c.dataKind || '') ? c.dataKind as LibraryCollection['dataKind'] : '',importBatch:c.importBatch||'',count:matches.length,coverUrl};
    }));
    return {settings,totals:{styles:active.length,images:visibleAssets.filter((a)=>IMAGE_EXTENSIONS.includes(a.extension)).length,prj:visibleAssets.filter((a)=>a.extension==='prj').length,complete,incomplete:active.length-complete,archived:archivedRows[0]?.total||0},collections:[...results.filter((c)=>!c.system),...results.filter((c)=>c.system)],updatedAt:styles[0]?.updatedAt.toISOString()||null};
  }
}

import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {Loader2} from 'lucide-react';
import type {GarmentAsset,LibraryActivity} from '@shared/api.interface';
import {useActivities} from '@client/src/api/library';
import {Button} from '@client/src/components/ui/button';
import {UserDisplay} from '@client/src/components/business-ui/user-display';
import {getApiErrorMessage} from '@client/src/lib/api-error';

export const ActivityTimeline:React.FC<{styleId?:string;compact?:boolean;fallback?:GarmentAsset[]}>=({styleId,compact=false,fallback=[]})=>{
 const [page,setPage]=useState(1);
 const feed=useActivities({styleId,page});
 if(feed.isLoading)return <div className="p-8 text-center"><Loader2 className="mx-auto size-4 animate-spin text-muted-foreground" /></div>;
 if(feed.error)return <div className="p-5 text-sm text-muted-foreground">{getApiErrorMessage(feed.error,'操作记录暂不可用')}<Button variant="ghost" size="sm" onClick={()=>feed.refetch()}>重试</Button></div>;
 const source:LibraryActivity[]=feed.data?.items.length?feed.data.items:page===1?fallback.map((a)=>({id:`asset-${a.id}`,styleId:a.styleId,styleCode:'',action:'upload',message:`资料入库：${a.name} · ${a.version}`,createdBy:'',createdAt:a.createdAt})):[];
 const items=compact?source.slice(0,3):source;
 return <div className="workspace-timeline">{!items?.length?<p className="py-5 text-sm text-muted-foreground">暂无操作记录</p>:items.map((item)=><div className="workspace-event" key={item.id}><span className="workspace-event-dot" /><div><p className="text-sm">{item.message}</p><div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">{!styleId&&item.styleId&&<Link className="text-primary" to={`/styles/${item.styleId}`}>{item.styleCode||'查看款式'}</Link>}{!compact&&item.createdBy&&<UserDisplay userId={item.createdBy} size="small" />}<span>{new Date(item.createdAt).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})}</span></div></div></div>)}
 {!compact&&feed.data&&(page>1||feed.data.hasMore)&&<div className="mt-5 flex items-center justify-center gap-3"><Button variant="outline" size="sm" disabled={page===1} onClick={()=>setPage(page-1)}>上一页</Button><span className="text-xs">{page}</span><Button variant="outline" size="sm" disabled={!feed.data.hasMore} onClick={()=>setPage(page+1)}>下一页</Button></div>}</div>;
};

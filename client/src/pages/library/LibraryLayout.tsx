import React,{useState} from 'react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {Bell,ChevronRight,HelpCircle,Search,Sparkles,UserRound,Settings2,Database} from 'lucide-react';
import {useOverview} from '@client/src/api/library';
import {Toaster} from '@client/src/components/ui/sonner';
import {Button} from '@client/src/components/ui/button';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@client/src/components/ui/dialog';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuTrigger} from '@client/src/components/ui/dropdown-menu';
import {Outlet} from 'react-router-dom';
import {SettingsDialog} from './WorkspaceDialogs';
import {ActivityTimeline} from './ActivityTimeline';
import './archive.css';

export const LibraryLayout:React.FC=()=>{
 const overview=useOverview(),navigate=useNavigate(),location=useLocation();
 const [help,setHelp]=useState(false),[updates,setUpdates]=useState(false),[settings,setSettings]=useState(false);
 return <div className="archive-shell"><header className="archive-header"><div className="archive-header-inner">
  <Link to="/" className="workspace-brand"><span className="workspace-mark">H</span><strong>汇黎服饰</strong></Link>
  <div className="workspace-breadcrumb"><span>工作空间</span><ChevronRight size={13} /><Link to="/">{overview.data?.settings.name||'服装资料中心'}</Link>{location.pathname.startsWith('/styles/')&&<><ChevronRight size={13} /><span>款式档案</span></>}</div>
  <div className="workspace-header-tools"><Button variant={location.pathname==='/image-search'?'secondary':'ghost'} size="sm" asChild><Link to="/image-search"><Sparkles /><span>AI 找款</span></Link></Button><Button variant="ghost" size="icon" aria-label="搜索款式" onClick={()=>navigate('/?focus=search')}><Search /></Button><Button variant="ghost" size="sm" onClick={()=>setHelp(true)}><HelpCircle /><span className="hidden sm:inline">帮助</span></Button><Button variant="ghost" size="icon" aria-label="查看更新记录" onClick={()=>setUpdates(true)}><Bell /></Button>
   <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="我的资料管理"><UserRound /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem disabled={!overview.data} onSelect={()=>setSettings(true)}><Settings2 size={15} />资料库设置</DropdownMenuItem><DropdownMenuItem asChild><Link to="/storage"><Database size={15} />用量概览</Link></DropdownMenuItem></DropdownMenuContent></DropdownMenu>
  </div>
 </div></header><main className="archive-main"><Outlet /></main><Toaster position="top-center" />
 {settings&&overview.data&&<SettingsDialog settings={overview.data.settings} onClose={()=>setSettings(false)} />}
 <Dialog open={help} onOpenChange={setHelp}><DialogContent><DialogHeader><DialogTitle>使用帮助</DialogTitle><DialogDescription>以 ERP 款号统一管理款式、图片和版型资料。</DialogDescription></DialogHeader><ol className="space-y-4 pl-5 text-sm leading-7 list-decimal"><li>使用“AI 找款”上传客户参考图，核对并修改识别标签后查找候选款。</li><li>搜索款号或名称，结合品类、标签、品牌、季节和基码筛选。</li><li>在款式中添加实拍图、PRJ 版型、尺寸表和工艺资料。版型预览图可关联具体 PRJ 版本。</li><li>资料集按所选条件自动归集；在资料库设置中调整“已齐套”的判定标准。</li><li>导入 ERP 的 CSV 可批量建档。已有款号默认跳过，勾选更新后只覆盖非空字段。</li></ol></DialogContent></Dialog>
 <Dialog open={updates} onOpenChange={setUpdates}><DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>更新记录</DialogTitle><DialogDescription>资料库和款式的最近操作。</DialogDescription></DialogHeader>{updates&&<ActivityTimeline />}</DialogContent></Dialog>
 </div>;
};

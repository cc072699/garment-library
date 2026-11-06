import React, { useMemo, useState } from 'react';
import { Maximize, Minus, Plus, RotateCcw, Layers, Scissors } from 'lucide-react';
import type { DxfBlock, DxfPath, DxfPreview } from '@shared/api.interface';
import { Button } from '@client/src/components/ui/button';
import { Checkbox } from '@client/src/components/ui/checkbox';
import { Label } from '@client/src/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@client/src/components/ui/select';
import { bounds } from './dxf';

interface DxfViewerProps {
  preview: DxfPreview;
  compact?: boolean;
  defaultAllLines?: boolean;
}
const COLORS: Record<string, string> = { '1': '#197e82', '7': '#b47736', '8': '#9273ab', '85': '#89918c' };

export const DxfViewer: React.FC<DxfViewerProps> = ({
  preview,
  compact = false,
  defaultAllLines = false,
}) => {
  const [selected, setSelected] = useState('all');
  const [zoom, setZoom] = useState(1);
  const [labels, setLabels] = useState(false);
  const [allLines, setAllLines] = useState(defaultAllLines);
  const [hidden, setHidden] = useState<string[]>([]);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [drag, setDrag] = useState<{ x: number; y: number; px: number; py: number } | null>(null);
  const visible = useMemo(() => selected==='all' ? preview.blocks : preview.blocks.filter((b: DxfBlock) => b.name===selected), [preview, selected]);
  const reset = () => { setZoom(1); setPan({ x: 0, y: 0 }); };
  const cols = visible.length>1 ? Math.min(4, visible.length) : 1;
  const height = Math.ceil(visible.length/cols) * 260;
  const width = cols * 260;
  const paint = (block: DxfBlock, index: number) => {
    const visiblePaths: DxfPath[] = block.paths.filter((p: DxfPath) => !hidden.includes(p.layer));
    const closedPaths: DxfPath[] = visiblePaths.filter((p: DxfPath) => p.closed);
    const paths: DxfPath[] = !allLines && closedPaths.length ? closedPaths : visiblePaths;
    const [x0, y0, x1, y1] = bounds(paths);
    const scale = Math.min(220/Math.max(x1-x0, .001), 205/Math.max(y1-y0, .001));
    const px = (index%cols)*260+20+(220-(x1-x0)*scale)/2;
    const py = Math.floor(index/cols)*260+30+(205-(y1-y0)*scale)/2;
    return <g key={block.name+index}>
      <text x={(index%cols)*260+20} y={Math.floor(index/cols)*260+17} fill="#6d7975" fontSize="10" fontFamily="sans-serif">{block.name.replace('Pattern_', '#')}</text>
      {paths.map((path: DxfPath, j: number) => {
        const points = path.points.map((p) => `${px+(p.x-x0)*scale},${py+(y1-p.y)*scale}`).join(' ');
        const props = { points, fill: 'none', stroke: COLORS[path.layer] || '#445f59', strokeWidth: 1.2, vectorEffect: 'non-scaling-stroke' };
        return path.closed ? <polygon key={j} {...props} /> : <polyline key={j} {...props} />;
      })}
      {labels && block.labels.filter((l) => !hidden.includes(l.layer) && !l.text.startsWith('#'))
        .map((l, j: number) => <text key={j} x={px+(l.x-x0)*scale} y={py+(y1-l.y)*scale}
          fill="#67736f" fontSize="8" fontFamily="sans-serif">{l.text}</text>)}
    </g>;
  };
  return <div className="overflow-hidden rounded-xl border border-[#dce3dc] bg-[#f4f7f1]">
    {!compact && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dce3dc] bg-white/70 p-3">
      <div className="flex flex-wrap items-center gap-2"><Scissors className="size-4 text-[#197e82]" />
        <span className="text-sm font-medium">纸样参考预览</span><span className="text-xs text-muted-foreground">{preview.blocks.length} 个纸样块</span></div>
      <div className="flex flex-wrap items-center gap-2"><Select value={selected} onValueChange={(v: string) => { setSelected(v); reset(); }}>
        <SelectTrigger aria-label="选择纸样块" className="w-44 bg-white"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">全部纸样 · 分片查看</SelectItem>
          {preview.blocks.map((b: DxfBlock, i: number) => <SelectItem key={b.name+i} value={b.name}>{b.name}</SelectItem>)}</SelectContent></Select>
        <Button size="icon" variant="ghost" aria-label="缩小纸样" onClick={() => setZoom((z: number) => Math.max(.5, z-.25))}><Minus /></Button>
        <span className="w-10 text-center text-xs tabular-nums">{Math.round(zoom*100)}%</span>
        <Button size="icon" variant="ghost" aria-label="放大纸样" onClick={() => setZoom((z: number) => Math.min(5, z+.25))}><Plus /></Button>
        <Button size="icon" variant="ghost" aria-label="适配画布" onClick={reset}><Maximize /></Button>
        <Button size="icon" variant="ghost" aria-label="重置纸样显示" onClick={() => { reset(); setHidden([]); setSelected('all'); setAllLines(defaultAllLines); }}><RotateCcw /></Button>
      </div></div>}
    <div className={compact ? 'h-60 overflow-hidden' : 'h-[420px] cursor-grab overflow-hidden active:cursor-grabbing'}
      onPointerDown={compact ? undefined : (e: React.PointerEvent<HTMLDivElement>) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag({ x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }); }}
      onPointerMove={compact ? undefined : (e: React.PointerEvent<HTMLDivElement>) => { if (drag) setPan({ x: drag.px+e.clientX-drag.x, y: drag.py+e.clientY-drag.y }); }}
      onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full touch-none" role="img" aria-label={`${preview.blocks.length}个纸样块的参考轮廓图`}
        style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: 'center' }}>
        {visible.map(paint)}
      </svg>
    </div>
    {!compact && <><div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#dce3dc] px-4 py-3">
      <span className="flex items-center gap-1 text-xs text-muted-foreground"><Layers className="size-3" />图层</span>
      {preview.layers.map((layer: string) => <Label key={layer} className="flex items-center gap-1.5 text-xs font-normal">
        <Checkbox aria-label={`显示图层 ${layer}`} checked={!hidden.includes(layer)} onCheckedChange={(value) =>
          setHidden((prev: string[]) => value ? prev.filter((v: string) => v!==layer) : [...prev, layer])} />{layer}</Label>)}
      <Label className="ml-auto flex items-center gap-2 text-xs font-normal"><Checkbox checked={allLines} onCheckedChange={(v) => setAllLines(v===true)} />显示全部线条</Label>
      <Label className="flex items-center gap-2 text-xs font-normal"><Checkbox checked={labels} onCheckedChange={(v) => setLabels(v===true)} />显示主要文字</Label>
    </div><p className="border-t border-[#dce3dc] px-4 py-2.5 text-xs leading-relaxed text-[#778278]">
      默认优先显示闭合轮廓，可切换全部线条；各块分别适配，非生产比例。{preview.version} · {preview.encoding}。{preview.warnings.join('；')}
    </p></>}
  </div>;
};

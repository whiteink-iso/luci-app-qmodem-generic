'use strict';
'require baseclass';

/*
 * QM UI v3 —— 现代极简网管设计系统（Modern Minimal Network Console）
 *
 * 设计理念（参考 UniFi / Linear / Apple 仪表盘）：
 *   1) 纯净克制：无背景图片、无弥散光斑、无重度毛玻璃，以清晰留白、1px 细边框
 *      与克制阴影建立层级，保证数据与射频指标的高可读性。
 *   2) 全主题自适应：所有表面、边框与文字令牌优先跟随宿主 LuCI 主题变量，
 *      自动探测明暗并切换内置高对比度浅/深色板；配色切换对全部 8 个视图生效。
 *   3) 响应式优先：1280 / 1024 / 820 / 560 四级断点，桌面与手机均整洁可用。
 *   4) 零数据侵入：仅负责视觉与通用组件，保持 ubus / rpcd / UCI 链路完全不变。
 */

/* ------------------------------------------------------------------ */
/* 1) 设计令牌（Design Tokens）                                        */
/* ------------------------------------------------------------------ */

var CSS_TOKENS = [
	'.qm-app{',
	'--qm-maxw:1360px;--qm-gap:16px;--qm-radius:14px;--qm-radius-sm:10px;--qm-radius-xs:8px;',
	'--qm-surface:var(--background-color-high,#ffffff);',
	'--qm-surface-2:var(--background-color-low,#f8fafc);',
	'--qm-surface-3:var(--background-color-normal,#f1f5f9);',
	'--qm-glass:var(--qm-surface);',
	'--qm-glass-bg:var(--qm-surface);',
	'--qm-glass-blur:none;',
	'--qm-glass-border:var(--qm-border);',
	'--qm-glass-border-soft:var(--qm-border-soft);',
	'--qm-glass-border-strong:var(--qm-border-strong);',
	'--qm-glass-inner:var(--qm-surface-2);',
	'--qm-glass-inner-border:var(--qm-border-soft);',
	'--qm-border:var(--border-color-medium,#e2e8f0);',
	'--qm-border-soft:var(--border-color-low,#eef2f6);',
	'--qm-border-strong:var(--border-color-high,#cbd5e1);',
	'--qm-text:var(--text-color-high,#0f172a);',
	'--qm-text-soft:var(--text-color-medium,#334155);',
	'--qm-text-muted:var(--text-color-low,#64748b);',
	'--qm-accent:var(--primary-color,var(--primary,var(--link-color,#2563eb)));',
	'--qm-accent-2:#0284c7;',
	'--qm-accent-3:#0d9488;',
	'--qm-ok:var(--success-color,#10b981);',
	'--qm-warn:var(--warning-color,#d97706);',
	'--qm-danger:var(--error-color,#dc2626);',
	'--qm-on-accent:#ffffff;--qm-on-hero:var(--qm-text);--qm-scrim:rgba(15,23,42,.42);',
	'--qm-shadow-color:rgba(15,23,42,0.05);',
	'--qm-shadow:0 1px 2px rgba(15,23,42,0.04),0 4px 12px -4px var(--qm-shadow-color);',
	'--qm-shadow-md:0 2px 6px rgba(15,23,42,0.05),0 10px 24px -8px rgba(15,23,42,0.08);',
	'--qm-shadow-lg:0 8px 28px -6px rgba(15,23,42,0.12);',
	'--qm-accent-soft:rgba(37,99,235,.09);--qm-accent-border:rgba(37,99,235,.26);',
	'--qm-ok-soft:rgba(16,185,129,.10);--qm-ok-border:rgba(16,185,129,.28);',
	'--qm-warn-soft:rgba(217,119,6,.10);--qm-warn-border:rgba(217,119,6,.28);',
	'--qm-danger-soft:rgba(220,38,38,.09);--qm-danger-border:rgba(220,38,38,.26);',
	'--qm-accent-gradient:var(--qm-accent);',
	'--qm-hero-gradient:var(--qm-surface);',
	'--qm-surface-gradient:var(--qm-surface);',
	'--qm-terminal-bg:#0f172a;--qm-terminal-head:#1e293b;--qm-terminal-border:rgba(255,255,255,0.10);',
	'--qm-terminal-text:#e2e8f0;--qm-terminal-muted:#94a3b8;',
	'--qm-terminal-gradient:#0f172a;',
	'--qm-font-sans:-apple-system,BlinkMacSystemFont,"Inter","SF Pro Text","Segoe UI",Roboto,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;',
	'--qm-font-mono:var(--font-family-monospace,ui-monospace,"SFMono-Regular","JetBrains Mono",Menlo,Consolas,monospace);',
	/* 兼容旧变量别名：全部收敛至 --qm-*，确保明暗与配色全局一致 */
	'--mt5700-bg:var(--qm-surface-3);--mt5700-card-bg:var(--qm-surface);--mt5700-card-bg-hover:var(--qm-surface);',
	'--mt5700-glass-bg:var(--qm-surface);--mt5700-float-bg:var(--qm-surface);--mt5700-subtle-bg:var(--qm-surface-2);',
	'--mt5700-text:var(--qm-text);--mt5700-text-secondary:var(--qm-text-soft);--mt5700-text-muted:var(--qm-text-muted);',
	'--mt5700-border:var(--qm-border);--mt5700-border-subtle:var(--qm-border-soft);--mt5700-border-focus:var(--qm-accent);',
	'--mt5700-divider:var(--qm-border-soft);',
	'--mt5700-accent:var(--qm-accent);--mt5700-accent-light:var(--qm-accent-2);--mt5700-accent-pale:var(--qm-accent-soft);',
	'--mt5700-cyan:var(--qm-accent-2);--mt5700-cyan-pale:var(--qm-accent-soft);',
	'--mt5700-green:var(--qm-ok);--mt5700-green-pale:var(--qm-ok-soft);',
	'--mt5700-amber:var(--qm-warn);--mt5700-danger:var(--qm-danger);--mt5700-danger-pale:var(--qm-danger-soft);',
	'--mt5700-radius-sm:var(--qm-radius-xs);--mt5700-radius-md:var(--qm-radius-sm);--mt5700-radius-lg:var(--qm-radius);--mt5700-radius-xl:var(--qm-radius);',
	'--mt5700-shadow-sm:var(--qm-shadow);--mt5700-shadow-md:var(--qm-shadow);--mt5700-shadow-lg:var(--qm-shadow-md);',
	'font-family:var(--qm-font-sans);color:var(--qm-text);-webkit-font-smoothing:antialiased;',
	'}',

	/* 深色模式：中性石墨深灰（适配 Argon #1e1e1e 与 Aurora/Material 深底），不依赖宿主可能残留的浅色 --background-color-* */
	'.qm-app.qm-dark,.qm-app.qm-dark .qm-app{',
	'--qm-surface:#22252b;',
	'--qm-surface-2:#1a1d23;',
	'--qm-surface-3:#14171c;',
	'--qm-border:rgba(255,255,255,0.10);',
	'--qm-border-soft:rgba(255,255,255,0.06);',
	'--qm-border-strong:rgba(255,255,255,0.18);',
	'--qm-text:#f1f5f9;',
	'--qm-text-soft:#cbd5e1;',
	'--qm-text-muted:#94a3b8;',
	'--qm-accent:var(--primary-color,var(--primary,#3b82f6));',
	'--qm-accent-2:#38bdf8;',
	'--qm-accent-3:#2dd4bf;',
	'--qm-ok:var(--success-color,#34d399);',
	'--qm-warn:var(--warning-color,#fbbf24);',
	'--qm-danger:var(--error-color,#f87171);',
	'--qm-scrim:rgba(0,0,0,.62);',
	'--qm-shadow-color:rgba(0,0,0,.35);',
	'--qm-shadow:0 1px 2px rgba(0,0,0,0.32),inset 0 1px 0 rgba(255,255,255,0.04);',
	'--qm-shadow-md:0 6px 20px -4px rgba(0,0,0,0.45),inset 0 1px 0 rgba(255,255,255,0.06);',
	'--qm-shadow-lg:0 16px 36px -6px rgba(0,0,0,0.58),inset 0 1px 0 rgba(255,255,255,0.07);',
	'--qm-accent-soft:rgba(59,130,246,.16);--qm-accent-border:rgba(59,130,246,.38);',
	'--qm-ok-soft:rgba(52,211,153,.14);--qm-ok-border:rgba(52,211,153,.34);',
	'--qm-warn-soft:rgba(251,191,36,.14);--qm-warn-border:rgba(251,191,36,.34);',
	'--qm-danger-soft:rgba(248,113,113,.14);--qm-danger-border:rgba(248,113,113,.34);',
	'--qm-terminal-bg:#090d16;--qm-terminal-head:#111827;--qm-terminal-border:rgba(255,255,255,0.10);',
	'}',

	'@supports (background:color-mix(in srgb,red 50%,blue)){',
	'.qm-app{',
	'--qm-accent-soft:color-mix(in srgb,var(--qm-accent) 11%,var(--qm-surface));',
	'--qm-accent-border:color-mix(in srgb,var(--qm-accent) 30%,var(--qm-surface));',
	'--qm-ok-soft:color-mix(in srgb,var(--qm-ok) 11%,var(--qm-surface));',
	'--qm-ok-border:color-mix(in srgb,var(--qm-ok) 30%,var(--qm-surface));',
	'--qm-warn-soft:color-mix(in srgb,var(--qm-warn) 12%,var(--qm-surface));',
	'--qm-warn-border:color-mix(in srgb,var(--qm-warn) 32%,var(--qm-surface));',
	'--qm-danger-soft:color-mix(in srgb,var(--qm-danger) 11%,var(--qm-surface));',
	'--qm-danger-border:color-mix(in srgb,var(--qm-danger) 30%,var(--qm-surface));',
	'}}'
].join('');

/* ------------------------------------------------------------------ */
/* 2) 基础排版、容器与杂项清理                                          */
/* ------------------------------------------------------------------ */

var CSS_BASE = [
	'.qm-app *,.qm-app *::before,.qm-app *::after{box-sizing:border-box}',
	'.qm-app .qm-shell,.qm-app [class$="-page"],.qm-app .mt-net,.qm-app .mt-system,.qm-app .mt-sms,',
	'.qm-app .mt-hardware,.qm-app .mt-terminal,.qm-app .mt-ui-page,.qm-app .mt-anime-container,',
	'.qm-app .mt5700-page,.qm-app .mtconn-page,.qm-app .mt-diag-page{width:100%;max-width:var(--qm-maxw);margin:0 auto}',
	'.qm-app h1,.qm-app h2,.qm-app h3,.qm-app h4{margin:0;color:var(--qm-text);line-height:1.3;letter-spacing:-0.015em}',
	'.qm-app .mt5700-page h1,.qm-app .mt5700-page h2,.qm-app .mt5700-page h3,.qm-app .mt5700-page h4,.qm-app .mt-ui-page h1,.qm-app .mt-ui-page h2,.qm-app .mt-ui-page h3,.qm-app .mt-ui-page h4,.qm-app .qm-shell h1,.qm-app .qm-shell h2,.qm-app .qm-shell h3,.qm-app .qm-shell h4,.qm-app .qm-card h1,.qm-app .qm-card h2,.qm-app .qm-card h3,.qm-app .qm-card h4,.qm-app .mt-net h1,.qm-app .mt-net h2,.qm-app .mt-net h3,.qm-app .mt-system h1,.qm-app .mt-system h2,.qm-app .mt-system h3,.qm-app .mt-terminal h1,.qm-app .mt-terminal h2,.qm-app .mt-terminal h3,.qm-app .mtconn-page h1,.qm-app .mtconn-page h2,.qm-app .mtconn-page h3,.qm-app .mt-diag-page h1,.qm-app .mt-diag-page h2,.qm-app .mt-diag-page h3{background:transparent!important;padding:0;border:0;box-shadow:none!important}',
	'.qm-app p{margin:0}',
	'.qm-app a{color:var(--qm-accent);text-decoration:none}',
	'.qm-app a:hover{text-decoration:underline}',
	'.qm-app hr{border:0;border-top:1px solid var(--qm-border-soft);margin:14px 0}',
	'.qm-app strong,.qm-app b{color:var(--qm-text)}',
	'.qm-app :focus-visible{outline:2px solid var(--qm-accent);outline-offset:2px;border-radius:6px}',
	/* 彻底移除所有装饰性弥散光斑与二次元全局背景层 */
	'.qm-app .qm-ambient-orb,.qm-app [class*="bg-glow"],.qm-app [class*="term-glow"],#mt5700-global-bg{display:none!important}'
].join('');

/* ------------------------------------------------------------------ */
/* 3) 配色方案（克制专业网管色板，支持浅/深色自动提亮）                   */
/* ------------------------------------------------------------------ */

var PALETTES = [
	{ id: 'ocean', name: '经典钴蓝', sub: '默认 · 专业网管蓝', gradient: 'linear-gradient(135deg,#2563eb,#0284c7)' },
	{ id: 'blue', name: '清爽海蓝', sub: '简洁明亮的科技蓝', gradient: 'linear-gradient(135deg,#0284c7,#0ea5e9)' },
	{ id: 'violet', name: '静谧靛紫', sub: '克制的靛紫点缀', gradient: 'linear-gradient(135deg,#4f46e5,#7c3aed)' },
	{ id: 'forest', name: '翡翠青绿', sub: '沉稳的青绿配色', gradient: 'linear-gradient(135deg,#059669,#0d9488)' },
	{ id: 'sunset', name: '暖琥珀橙', sub: '清晰的暖橙强调', gradient: 'linear-gradient(135deg,#d97706,#ea580c)' },
	{ id: 'rose', name: '绯红玫瑰', sub: '柔和的玫红点缀', gradient: 'linear-gradient(135deg,#e11d48,#db2777)' },
	{ id: 'custom', name: '自定义主色', sub: '自行挑选主色调', gradient: 'linear-gradient(135deg,var(--qm-custom-start,#2563eb),var(--qm-custom-end,#0284c7))' },
	{ id: 'follow', name: '跟随系统主题', sub: '使用 LuCI 主题主色', gradient: 'linear-gradient(135deg,#475569,#94a3b8)' }
];

var CSS_PALETTES = [
	'.qm-app[data-qm-palette="ocean"]{--qm-accent:#2563eb;--qm-accent-2:#0284c7;--qm-accent-3:#0d9488;--qm-accent-gradient:#2563eb}',
	'.qm-app[data-qm-palette="blue"]{--qm-accent:#0284c7;--qm-accent-2:#0ea5e9;--qm-accent-3:#2563eb;--qm-accent-gradient:#0284c7}',
	'.qm-app[data-qm-palette="violet"]{--qm-accent:#4f46e5;--qm-accent-2:#7c3aed;--qm-accent-3:#6366f1;--qm-accent-gradient:#4f46e5}',
	'.qm-app[data-qm-palette="forest"]{--qm-accent:#059669;--qm-accent-2:#0d9488;--qm-accent-3:#10b981;--qm-accent-gradient:#059669}',
	'.qm-app[data-qm-palette="sunset"]{--qm-accent:#d97706;--qm-accent-2:#ea580c;--qm-accent-3:#f59e0b;--qm-accent-gradient:#d97706}',
	'.qm-app[data-qm-palette="rose"]{--qm-accent:#e11d48;--qm-accent-2:#db2777;--qm-accent-3:#f43f5e;--qm-accent-gradient:#e11d48}',
	'.qm-app[data-qm-palette="custom"]{--qm-accent:var(--qm-custom-start);--qm-accent-2:var(--qm-custom-end);--qm-accent-3:var(--qm-custom-end);--qm-accent-gradient:var(--qm-custom-start)}',
	'.qm-app[data-qm-tone="light"]{--qm-surface:#ffffff;--qm-surface-2:#f8fafc;--qm-surface-3:#f1f5f9;--qm-glass:#ffffff;',
	'--qm-border:#e2e8f0;--qm-border-soft:#eef2f6;--qm-border-strong:#cbd5e1;',
	'--qm-text:#0f172a;--qm-text-soft:#334155;--qm-text-muted:#64748b}',
	'.qm-app[data-qm-tone="dark"]{--qm-surface:#111827;--qm-surface-2:#182132;--qm-surface-3:#0b0f17;--qm-glass:#111827;',
	'--qm-border:#263244;--qm-border-soft:#1d2738;--qm-border-strong:#384860;',
	'--qm-text:#f1f5f9;--qm-text-soft:#cbd5e1;--qm-text-muted:#94a3b8}',
	'.qm-app.qm-dark[data-qm-palette="ocean"]{--qm-accent:#3b82f6;--qm-accent-2:#38bdf8;--qm-accent-3:#2dd4bf;--qm-accent-gradient:#3b82f6}',
	'.qm-app.qm-dark[data-qm-palette="blue"]{--qm-accent:#38bdf8;--qm-accent-2:#60a5fa;--qm-accent-gradient:#0ea5e9}',
	'.qm-app.qm-dark[data-qm-palette="violet"]{--qm-accent:#818cf8;--qm-accent-2:#a78bfa;--qm-accent-gradient:#6366f1}',
	'.qm-app.qm-dark[data-qm-palette="forest"]{--qm-accent:#34d399;--qm-accent-2:#2dd4bf;--qm-accent-gradient:#10b981}',
	'.qm-app.qm-dark[data-qm-palette="sunset"]{--qm-accent:#fbbf24;--qm-accent-2:#fb923c;--qm-accent-gradient:#d97706}',
	'.qm-app.qm-dark[data-qm-palette="rose"]{--qm-accent:#fb7185;--qm-accent-2:#f472b6;--qm-accent-gradient:#e11d48}'
].join('');

/* ------------------------------------------------------------------ */
/* 4) 标准组件（QM UI v3）                                             */
/* ------------------------------------------------------------------ */

var CSS_COMPONENTS = [
	'.qm-shell{display:flex;flex-direction:column;gap:var(--qm-gap);padding:2px 0 28px}',
	'.qm-grid{display:grid;gap:var(--qm-gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}',
	'.qm-grid-2{display:grid;gap:var(--qm-gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr))}',
	'.qm-grid-3{display:grid;gap:var(--qm-gap);grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}',
	'.qm-span-all{grid-column:1/-1}',

	'.qm-card{position:relative;padding:18px 20px;border:1px solid var(--qm-border);border-radius:var(--qm-radius);',
	'background:var(--qm-surface);box-shadow:var(--qm-shadow);transition:border-color .16s ease,box-shadow .16s ease}',
	'.qm-card:hover{border-color:var(--qm-border-strong);box-shadow:var(--qm-shadow-md)}',
	'.qm-card.is-flat{box-shadow:none}',
	'.qm-card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}',
	'.qm-card-title{display:flex;align-items:center;gap:8px;min-width:0;font-size:13.5px;font-weight:650;color:var(--qm-text)}',
	'.qm-card-title svg{width:16px;height:16px;flex:0 0 auto;stroke:var(--qm-text-muted)}',
	'.qm-card-sub{margin-top:2px;font-size:12px;line-height:1.45;color:var(--qm-text-muted)}',
	'.qm-card-foot{margin-top:14px;padding-top:12px;border-top:1px solid var(--qm-border-soft)}',

	'.qm-kv{display:flex;flex-direction:column}',
	'.qm-kv-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:8px 0;',
	'border-bottom:1px solid var(--qm-border-soft);font-size:12.5px;line-height:1.5}',
	'.qm-kv-row:last-child{border-bottom:0}',
	'.qm-kv-key{flex:0 0 auto;color:var(--qm-text-muted);font-weight:500}',
	'.qm-kv-val{min-width:0;text-align:right;font-weight:600;color:var(--qm-text);word-break:break-word;font-variant-numeric:tabular-nums}',

	'.qm-stat{display:flex;flex-direction:column;gap:4px;padding:14px 16px;border:1px solid var(--qm-border-soft);',
	'border-radius:var(--qm-radius-sm);background:var(--qm-surface-2)}',
	'.qm-stat-label{font-size:11.5px;font-weight:500;color:var(--qm-text-muted)}',
	'.qm-stat-val{font-size:20px;font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums;color:var(--qm-text);text-align:left}',
	'.qm-stat-sub{font-size:11px;color:var(--qm-text-muted)}',

	'.qm-badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;',
	'border:1px solid var(--qm-border);background:var(--qm-surface-2);color:var(--qm-text-soft);',
	'font-size:11px;font-weight:600;line-height:1.4;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}',
	'.qm-badge.is-ok{background:var(--qm-ok-soft);border-color:var(--qm-ok-border);color:var(--qm-ok)}',
	'.qm-badge.is-warn{background:var(--qm-warn-soft);border-color:var(--qm-warn-border);color:var(--qm-warn)}',
	'.qm-badge.is-danger{background:var(--qm-danger-soft);border-color:var(--qm-danger-border);color:var(--qm-danger)}',
	'.qm-badge.is-accent{background:var(--qm-accent-soft);border-color:var(--qm-accent-border);color:var(--qm-accent)}',
	'.qm-dot{width:6px;height:6px;border-radius:50%;background:var(--qm-text-muted);flex:0 0 auto;display:inline-block}',
	'.qm-dot.is-ok{background:var(--qm-ok)}.qm-dot.is-warn{background:var(--qm-warn)}',
	'.qm-dot.is-danger{background:var(--qm-danger)}.qm-dot.is-accent{background:var(--qm-accent)}',

	'.qm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:34px;padding:6px 14px;',
	'border:1px solid var(--qm-border);border-radius:var(--qm-radius-xs);background:var(--qm-surface);',
	'color:var(--qm-text);font-size:12.5px;font-weight:600;white-space:nowrap;flex-shrink:0;cursor:pointer;transition:background-color .14s ease,border-color .14s ease,color .14s ease}',
	'.qm-btn svg{width:14px;height:14px;flex:0 0 auto}',
	'.qm-btn:hover{background:var(--qm-surface-2);border-color:var(--qm-border-strong)}',
	'.qm-btn-primary{background:var(--qm-accent);border-color:var(--qm-accent);color:var(--qm-on-accent)}',
	'.qm-btn-primary:hover{background:var(--qm-accent);filter:brightness(1.06);border-color:var(--qm-accent)}',
	'.qm-btn-danger{background:var(--qm-danger);border-color:var(--qm-danger);color:#fff}',
	'.qm-btn[disabled]{opacity:.52;cursor:not-allowed}',

	'.qm-alert{display:flex;gap:8px;padding:10px 14px;border-radius:var(--qm-radius-sm);border:1px solid var(--qm-border);',
	'background:var(--qm-surface-2);color:var(--qm-text-soft);font-size:12.5px;line-height:1.55}',
	'.qm-alert.is-ok{background:var(--qm-ok-soft);border-color:var(--qm-ok-border);color:var(--qm-ok)}',
	'.qm-alert.is-warn{background:var(--qm-warn-soft);border-color:var(--qm-warn-border);color:var(--qm-warn)}',
	'.qm-alert.is-danger{background:var(--qm-danger-soft);border-color:var(--qm-danger-border);color:var(--qm-danger)}',

	'.qm-empty{padding:28px 16px;text-align:center;color:var(--qm-text-muted);font-size:12.5px}',
	'.qm-app .qm-error-banner{display:flex;gap:8px;align-items:flex-start;padding:10px 14px;border-radius:var(--qm-radius-sm);background:var(--qm-danger-soft);border:1px solid var(--qm-danger-border);color:var(--qm-danger);font-size:12.5px;line-height:1.55;margin-bottom:12px;word-break:break-word}',
	'.qm-app .qm-error-banner::before{content:"!";flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:var(--qm-danger);color:#fff;font-weight:700;font-size:11px;margin-top:1px}',
	'.qm-app .qm-warn-banner{display:flex;gap:8px;align-items:flex-start;padding:10px 14px;border-radius:var(--qm-radius-sm);background:var(--qm-warn-soft);border:1px solid var(--qm-warn-border);color:var(--qm-warn);font-size:12.5px;line-height:1.55;margin-bottom:12px;word-break:break-word}',
	'.qm-app .qm-warn-banner::before{content:"!";flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:var(--qm-warn);color:#fff;font-weight:700;font-size:11px;margin-top:1px}',
	'.qm-mono{font-family:var(--qm-font-mono);font-size:12px;line-height:1.55;white-space:pre-wrap;word-break:break-all}',
	'.qm-scroll{max-height:340px;overflow:auto;-webkit-overflow-scrolling:touch}',
	'.qm-table-wrap{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}',
	'.qm-progress{height:6px;border-radius:999px;background:var(--qm-surface-3);overflow:hidden}',
	'.qm-progress>i{display:block;height:100%;border-radius:999px;background:var(--qm-accent);transition:width .35s ease}',
	'.qm-hide-sm{display:initial}.qm-only-sm{display:none}',
	'.qm-terminal{background:var(--qm-terminal-bg);color:var(--qm-terminal-text);border:1px solid var(--qm-terminal-border);',
	'border-radius:var(--qm-radius-sm);padding:12px 14px;font-family:var(--qm-font-mono);font-size:12px;overflow:auto}'
].join('');

/* ------------------------------------------------------------------ */
/* 5) 外观设置与拓扑组件                                                */
/* ------------------------------------------------------------------ */

var CSS_APPEARANCE = [
	'.qm-app .qm-appearance-card{margin-bottom:16px}',
	'.qm-app .qm-btn-primary,.qm-app .mt-sys-btn-primary,.qm-app .mtconn-btn-primary,.qm-app .mt-sms-btn-primary,',
	'.qm-app .cbi-button-apply,.qm-app .cbi-button-action{background:var(--qm-accent)!important;border-color:var(--qm-accent)!important;color:var(--qm-on-accent)!important;box-shadow:none!important}',
	'.qm-app .cbi-button-apply:hover,.qm-app .cbi-button-action:hover,.qm-app .mtconn-btn-primary:hover,.qm-app .mt-sys-btn-primary:hover{filter:brightness(1.07)}',
	'.qm-app .cbi-button-negative,.qm-app .mtconn-btn-danger,.qm-app .mt-sys-btn-danger{background:var(--qm-danger-soft)!important;border-color:var(--qm-danger-border)!important;color:var(--qm-danger)!important;box-shadow:none!important}',
	'.qm-app .cbi-button-negative:hover,.qm-app .mtconn-btn-danger:hover,.qm-app .mt-sys-btn-danger:hover{background:var(--qm-danger)!important;border-color:var(--qm-danger)!important;color:#fff!important}',
	'.qm-app .qm-appearance-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,175px),1fr));gap:10px;margin:14px 0}',
	'.qm-app .qm-palette-option{display:flex;flex-direction:column;align-items:stretch;gap:5px;min-width:0;padding:10px 12px;',
	'border:1px solid var(--qm-border);border-radius:var(--qm-radius-sm);background:var(--qm-surface);color:var(--qm-text);text-align:left;cursor:pointer;transition:border-color .15s ease,background-color .15s ease}',
	'.qm-app .qm-palette-option:hover{border-color:var(--qm-border-strong);background:var(--qm-surface-2)}',
	'.qm-app .qm-palette-option.is-selected{border-color:var(--qm-accent);box-shadow:0 0 0 2px var(--qm-accent-soft);background:var(--qm-surface-2)}',
	'.qm-app .qm-palette-swatch{display:block;height:28px;border-radius:6px;margin-bottom:3px;background:var(--qm-preview-gradient)}',
	'.qm-app .qm-palette-option strong{font-size:12.5px;font-weight:650;line-height:1.4;white-space:normal}',
	'.qm-app .qm-palette-option small{font-size:11px;color:var(--qm-text-muted);line-height:1.4}',
	'.qm-app .qm-custom-colors{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin:12px 0 14px}',
	'.qm-app .qm-custom-colors label{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--qm-text-soft)}',
	'.qm-app .qm-custom-colors input[type="color"]{width:46px;height:34px;border:1px solid var(--qm-border);border-radius:6px;padding:2px;background:var(--qm-surface);cursor:pointer}',
	'.qm-app .qm-appearance-status{font-size:12px;color:var(--qm-text-muted);line-height:1.6;margin-top:8px}',
	'.qm-app .qm-topology{display:flex;align-items:stretch;padding:10px 0 4px;width:100%;min-width:0}',
	'.qm-app .qm-topology-node{flex:1 1 0;display:flex;align-items:center;gap:11px;min-width:0;min-height:72px;padding:12px 14px;',
	'border:1px solid var(--qm-border);border-radius:var(--qm-radius-sm);background:var(--qm-surface-2)}',
	'.qm-app .qm-topology-number{display:flex;align-items:center;justify-content:center;flex:0 0 28px;height:28px;border-radius:7px;',
	'background:var(--qm-accent-soft);color:var(--qm-accent);border:1px solid var(--qm-accent-border);font-size:11px;font-weight:700;font-family:var(--qm-font-mono)}',
	'.qm-app .qm-topology-copy{display:flex;flex-direction:column;gap:2px;min-width:0}',
	'.qm-app .qm-topology-title{font-size:13px;font-weight:650;line-height:1.35;white-space:normal;overflow-wrap:anywhere}',
	'.qm-app .qm-topology-sub{font-size:11.5px;line-height:1.4;color:var(--qm-text-muted);white-space:normal;overflow-wrap:anywhere;font-family:var(--qm-font-mono)}',
	'.qm-app .qm-topology-node.is-ok{border-color:var(--qm-ok-border)}',
	'.qm-app .qm-topology-node.is-ok .qm-topology-sub{color:var(--qm-ok)}',
	'.qm-app .qm-topology-link{position:relative;flex:0 0 34px;align-self:center;min-width:0;height:20px;color:var(--qm-accent)}',
	'.qm-app .qm-topology-link::before{content:"";position:absolute;top:9px;left:3px;right:3px;height:2px;border-radius:2px;',
	'background:repeating-linear-gradient(90deg,currentColor 0 5px,transparent 5px 10px);opacity:.45}',
	'.qm-app .qm-topology-link::after{content:"";position:absolute;left:3px;top:6.5px;width:7px;height:7px;border-radius:50%;background:currentColor;animation:qmTopologyFlow 2.2s ease-in-out infinite}',
	'.qm-app .qm-topology-link.is-idle{color:var(--qm-text-muted);opacity:.45}',
	'.qm-app .qm-topology-link.is-idle::after{display:none}',
	'@keyframes qmTopologyFlow{0%{left:3px;opacity:0}18%{opacity:1}82%{opacity:1}100%{left:calc(100% - 10px);opacity:0}}',
	'@keyframes qmTopologyFlowDown{0%{top:3px;opacity:0}18%{opacity:1}82%{opacity:1}100%{top:calc(100% - 10px);opacity:0}}',
	'@media(max-width:820px){.qm-app .qm-topology{flex-direction:column;padding-top:8px}',
	'.qm-app .qm-topology-node{flex:none;width:100%;min-height:60px;padding:11px 13px}',
	'.qm-app .qm-topology-link{flex:0 0 22px;height:22px;width:20px;align-self:center}',
	'.qm-app .qm-topology-link::before{left:9px;top:2px;bottom:2px;right:auto;width:2px;height:auto;background:repeating-linear-gradient(180deg,currentColor 0 5px,transparent 5px 10px)}',
	'.qm-app .qm-topology-link::after{left:6.5px;top:2px;animation-name:qmTopologyFlowDown}}'
].join('');

/* ------------------------------------------------------------------ */
/* 6) 统一历史视图适配层（极简网管风全站统一）                           */
/* ------------------------------------------------------------------ */

var CARD_CLASSES = [
	'mt-adv-card', 'mt-adv-topo-card', 'mt-control-card', 'mt-diag-card',
	'mt-diag-topo-card', 'mt-info-card', 'mt-lock-cell-card', 'mt-net-card',
	'mt-hardware-band', 'mt-hardware-tools', 'mt-scan-panel',
	'mt-sys-topo-card', 'mt-system-card', 'mt-system-maint-tools', 'mt-system-maintenance',
	'mt-terminal-card', 'mt-ui-card', 'mtconn-card', 'mtconn-config-card',
	'mtconn-topo-card', 'qm-glass-card', 'qm-address-card'
];
var SUB_CARD_CLASSES = [
	'mt-net-metric-card', 'mtconn-fact-card', 'mt-locksum', 'mt-system-temp-box',
	'mt-control-state-current', 'qm-stat-card', 'qm-cc-card', 'qm-ip-box',
	'qm-mini-item', 'mt-band-option'
];
var HERO_CLASSES = [
	'qm-hero', 'mt-ui-hero', 'mt-system-hero', 'mtconn-hero', 'mt-diag-hero', 'mt-net-hero',
	'mt-sms-hero', 'mt-terminal-hero', 'mt-hardware-head'
];
var TITLE_CLASSES = [
	'mt-card-title', 'mt-diag-title', 'mt-net-title', 'mt-ssb-serving-title', 'mt-system-title',
	'mtconn-sec-title', 'mtconn-title', 'mtconn-topo-title', 'qm-card-title'
];
var SUB_CLASSES = [
	'mt-diag-sub', 'mt-net-sub', 'mt-system-sub', 'mtconn-sec-sub', 'mtconn-sub', 'mtconn-topo-sub',
	'qm-card-sub', 'qm-hero-sub', 'qm-stat-sub', 'mt-control-desc', 'mt-net-kicker', 'mt-system-kicker'
];
var BADGE_CLASSES = [
	'mt-diag-badge', 'mt-net-badge', 'mt-sms-count-badge', 'mtconn-badge', 'qm-badge', 'qm-cc-badge',
	'qm-pill-tag', 'qm-status-badge', 'mt-cell-role', 'mt-locksum-chip'
];
var GRID_CLASSES = [
	'mt-control-grid', 'mt-info-grid-all', 'mt-lock-cell-grid', 'mt-net-grid', 'mt-system-grid',
	'mtconn-address-grid', 'mtconn-session-grid', 'qm-mini-grid',
	'mt-net-metrics', 'mtconn-facts', 'qm-grid-2', 'qm-grid-3', 'qm-shortcuts', 'qm-traffic-layout',
	'mt-hardware-bands', 'mt-system-thermal-form'
];
var ROW_CLASSES = [
	'mt-info-row', 'mt-net-row', 'mt-system-row', 'mtconn-kv-row', 'qm-ip-row', 'qm-list-row',
	'mt-control-state', 'mtconn-dial-item', 'mt-sms-contact', 'qm-kv-item'
];
var KEY_CLASSES = [
	'mt-info-key', 'mt-modem-bar-label', 'mt-net-metric-label', 'mt-sbar-label', 'mtconn-dial-key',
	'mtconn-fact-label', 'mtconn-kv-label', 'qm-mini-label', 'qm-stat-label', 'mt-locksum-label'
];
var VAL_CLASSES = [
	'mt-info-val', 'mt-system-temp-val', 'mtconn-dial-val', 'mtconn-fact-val', 'mtconn-kv-val',
	'qm-ip-val', 'mt-sbar-value'
];
var BTN_CLASSES = [
	'mt-diag-back-btn', 'mt-diag-save-btn', 'mt-sms-btn', 'mt-sys-btn', 'mtconn-btn', 'qm-refresh-btn'
];
var MONO_CLASSES = [ 'mt-hardware-raw', 'mt-scan-raw', 'mt-system-raw', 'mtconn-term-log' ];

function sel(list) {
	return list.map(function(c) { return '.qm-app .' + c; }).join(',');
}
function selDesc(list, suffix) {
	return list.map(function(c) { return '.qm-app .' + c + suffix; }).join(',');
}

var CSS_LEGACY = [
	/* 主卡片：纯净白底 / 深石板底 + 1px 细边框，无模糊无上跳动画 */
	sel(CARD_CLASSES) + '{background:var(--qm-surface)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;',
	'border:1px solid var(--qm-border)!important;border-radius:var(--qm-radius)!important;box-shadow:var(--qm-shadow)!important;color:var(--qm-text);',
	'transition:border-color .16s ease,box-shadow .16s ease}',
	selDesc(CARD_CLASSES, ':hover') + '{border-color:var(--qm-border-strong)!important;box-shadow:var(--qm-shadow-md)!important;transform:none!important}',

	/* 次级内嵌卡（指标磁贴 / 锁频汇总 / 温度块） */
	sel(SUB_CARD_CLASSES) + '{background:var(--qm-surface-2)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;',
	'border:1px solid var(--qm-border-soft)!important;border-radius:var(--qm-radius-sm)!important;box-shadow:none!important;color:var(--qm-text)}',

	/* 统一极简页头（Hero）：干净表面卡 + 清晰主标题，去掉厚重深蓝渐变与反色杂讯 */
	sel(HERO_CLASSES) + '{background:var(--qm-surface)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;',
	'border:1px solid var(--qm-border)!important;border-radius:var(--qm-radius)!important;box-shadow:var(--qm-shadow)!important;',
	'color:var(--qm-text)!important;padding:18px 22px!important;margin:0 0 16px!important;position:relative;overflow:hidden}',
	selDesc(HERO_CLASSES, '::before') + '{content:none!important;display:none!important}',
	selDesc(HERO_CLASSES, ' h2') + '{color:var(--qm-text)!important;background:none!important;-webkit-text-fill-color:currentColor!important;font-size:19px!important;font-weight:700!important;letter-spacing:-0.02em!important;margin:0 0 4px!important}',
	selDesc(HERO_CLASSES, ' p') + ',' + selDesc(HERO_CLASSES, ' .qm-hero-sub') + '{color:var(--qm-text-muted)!important;font-size:12.5px!important;line-height:1.5!important}',
	selDesc(HERO_CLASSES, ' [class*="kicker"]') + ',' + selDesc(HERO_CLASSES, ' [class*="eyebrow"]') + '{color:var(--qm-accent)!important;font-size:11px!important;font-weight:700!important;letter-spacing:.06em;text-transform:uppercase}',
	selDesc(HERO_CLASSES, ' .qm-hero-title') + '{background:none!important;-webkit-text-fill-color:currentColor!important;color:var(--qm-text)!important}',
	selDesc(HERO_CLASSES, ' button:not(.cbi-button-apply):not(.cbi-button-negative):not(.mtconn-btn-primary):not(.mt-sys-btn-primary):not(.mtconn-btn-danger):not(.mt-sys-btn-danger)') + ',' +
	selDesc(HERO_CLASSES, ' a.btn') + '{background:var(--qm-surface-2)!important;color:var(--qm-text)!important;border:1px solid var(--qm-border)!important;box-shadow:none!important}',
	selDesc(HERO_CLASSES, ' button:not(.cbi-button-apply):not(.cbi-button-negative):not(.mtconn-btn-primary):not(.mt-sys-btn-primary):not(.mtconn-btn-danger):not(.mt-sys-btn-danger):hover') + ',' +
	selDesc(HERO_CLASSES, ' a.btn:hover') + '{background:var(--qm-surface-3)!important;border-color:var(--qm-border-strong)!important}',

	/* 标题与副标题 */
	sel(TITLE_CLASSES) + '{display:flex;align-items:center;gap:8px;min-width:0;font-size:14px;font-weight:650;',
	'color:var(--qm-text);line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;',
	'background-image:none!important;-webkit-text-fill-color:currentColor!important}',
	selDesc(TITLE_CLASSES, ' svg') + '{width:16px;height:16px;flex:0 0 auto;stroke:var(--qm-accent)}',
	sel(SUB_CLASSES) + '{color:var(--qm-text-muted);font-size:12px;line-height:1.5}',

	'.qm-app .qm-card-head,.qm-app [class*="-card-head"],.qm-app [class*="-head"]>*{min-width:0}',
	'.qm-app .qm-card-head>*:first-child,.qm-app [class*="-card-head"]>*:first-child{flex:1 1 auto}',
	'.qm-app [class*="-val"],.qm-app [class*="-value"],.qm-app [class*="-label"],.qm-app [class*="-kicker"]{background-image:none!important;-webkit-text-fill-color:currentColor!important}',

	/* 徽章 */
	sel(BADGE_CLASSES) + '{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:3px 9px;',
	'border:1px solid var(--qm-border);border-radius:999px;background:var(--qm-surface-2);',
	'color:var(--qm-text-soft);font-size:11px;font-weight:600;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',

	/* 栅格 */
	sel(GRID_CLASSES) + '{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))}',
	'.qm-app .mt-hardware-caps{display:flex;flex-wrap:wrap;gap:6px}',
	'.qm-app .mt-net-row.mt-net-row-block{display:block}',
	'.qm-app .mt-net-row-block>span:first-child{display:block;margin-bottom:8px}',
	'.qm-app .mt-locksum{min-width:0;width:100%;padding:12px;box-sizing:border-box}',
	'.qm-app .mt-locksum-group{display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:6px 0}',
	'.qm-app .mt-locksum-chips{display:flex;flex-wrap:wrap;gap:5px;min-width:0;max-width:100%}',
	'.qm-app .mt-locksum-chip{flex:0 0 auto;padding:2px 8px;min-width:26px;box-shadow:none}',

	/* 键值行 */
	sel(ROW_CLASSES) + '{display:flex;align-items:baseline;justify-content:space-between;gap:12px;',
	'padding:8px 0;border-bottom:1px solid var(--qm-border-soft);font-size:12.5px}',
	selDesc(ROW_CLASSES, ':last-child') + '{border-bottom:0}',
	sel(KEY_CLASSES) + '{color:var(--qm-text-muted);font-size:12px;font-weight:500}',
	sel(VAL_CLASSES) + '{font-weight:600;text-align:right;word-break:break-word;font-variant-numeric:tabular-nums;color:var(--qm-text)}',

	/* 按钮统一 */
	sel(BTN_CLASSES) + ',.qm-app .btn,.qm-app .cbi-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;',
	'min-height:34px;padding:6px 14px;border:1px solid var(--qm-border);border-radius:var(--qm-radius-xs);',
	'background:var(--qm-surface);color:var(--qm-text);font-size:12.5px;font-weight:600;white-space:nowrap;flex-shrink:0;cursor:pointer;',
	'transition:background-color .14s ease,border-color .14s ease,color .14s ease;box-shadow:none}',
	selDesc(BTN_CLASSES, ':hover') + ',.qm-app .btn:hover,.qm-app .cbi-button:hover{background:var(--qm-surface-2);border-color:var(--qm-border-strong);transform:none}',
	sel(BTN_CLASSES.filter(function(c) { return /primary|save/.test(c); })) +
		'{background:var(--qm-accent)!important;border-color:var(--qm-accent)!important;color:var(--qm-on-accent)!important}',

	/* 等宽输出块 */
	sel(MONO_CLASSES) + '{font-family:var(--qm-font-mono);font-size:12px;line-height:1.6;',
	'white-space:pre-wrap;word-break:break-all;background:var(--qm-surface-2);color:var(--qm-text);',
	'border:1px solid var(--qm-border-soft);border-radius:var(--qm-radius-sm);padding:12px 14px}',

	/* 进度条（仅作用于轨道，不包裹整行 .mt-sbar） */
	'.qm-app .qm-mini-bar,.qm-app .mt-sbar-track{background:var(--qm-surface-3);border-radius:999px;overflow:hidden}',
	'.qm-app .mt-sbar-fill{background:var(--qm-accent)}',
	'.qm-app .qm-mini-item{display:flex;flex-direction:column;gap:4px}',

	/* 表单控件：明暗主题清晰可读 */
	'.qm-app .cbi-input-text,.qm-app .cbi-input-select,.qm-app .cbi-input-textarea,',
	'.qm-app input[type="text"],.qm-app input[type="password"],.qm-app input[type="number"],.qm-app select,.qm-app textarea',
	'{background:var(--qm-surface)!important;color:var(--qm-text)!important;border:1px solid var(--qm-border)!important;',
	'border-radius:var(--qm-radius-xs)!important;padding:7px 10px!important;font-size:13px;max-width:100%;min-width:0;box-sizing:border-box;backdrop-filter:none!important}',
	'.qm-app input:focus,.qm-app select:focus,.qm-app textarea:focus{border-color:var(--qm-accent)!important;box-shadow:0 0 0 3px var(--qm-accent-soft)!important;outline:none!important;background:var(--qm-surface)!important}',
	'.qm-app .mt-control-row{grid-template-columns:minmax(0,140px) minmax(0,1fr)}',
	'.qm-app .mt-control-row>*,.qm-app .cbi-value>*,.qm-app .cbi-value-field>*,.qm-app .mt-sms-compose-row>*{min-width:0;max-width:100%}',
	'.qm-app .mtconn-config-card .cbi-value,.qm-app .mt-diag-card .cbi-value{display:grid;grid-template-columns:minmax(0,160px) minmax(0,1fr);gap:12px;align-items:center}',
	'.qm-app .mtconn-config-card .cbi-value-title,.qm-app .mt-diag-card .cbi-value-title{float:none;width:auto;padding:0;text-align:left;color:var(--qm-text-soft);font-size:12.5px;font-weight:500}',
	'.qm-app .mtconn-config-card .cbi-value-field,.qm-app .mt-diag-card .cbi-value-field{margin:0;padding:0;min-width:0;width:100%}',
	'.qm-app .mtconn-address-grid{grid-template-columns:1fr}',
	'.qm-app .mtconn-inbound-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px;padding-top:12px}',
	'.qm-app .qm-ip-val,.qm-app .mtconn-kv-val,.qm-app .mt-system-row strong,.qm-app .mt-net-row strong,.qm-app .qm-list-row strong',
	'{min-width:0;overflow-wrap:anywhere;word-break:normal}',
	'.qm-app .qm-list-row>span:first-child,.qm-app .mt-net-row>span:first-child,.qm-app .mt-system-row>span:first-child{flex:0 1 45%;min-width:0}',
	'.qm-app .mt-control-section{margin-top:20px}',
	'.qm-app .mt-control-section-head h3{font-size:15px;font-weight:700;color:var(--qm-text)}',
	'.qm-app .mt-control-note{background:var(--qm-warn-soft);border:1px solid var(--qm-warn-border);color:var(--qm-warn);border-radius:var(--qm-radius-xs);padding:10px 12px;font-size:12px;line-height:1.5}',
	'.qm-app .mt-modem-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--qm-surface);border:1px solid var(--qm-border);border-radius:var(--qm-radius-sm);padding:8px 14px;box-shadow:var(--qm-shadow)}',

	/* AT 终端黑曜石面板在浅/深色下保持精致一致 */
	'.qm-app .mt-terminal-output{background:var(--qm-terminal-bg)!important;border:1px solid var(--qm-terminal-border)!important;border-radius:var(--qm-radius)!important;box-shadow:var(--qm-shadow-md)!important;backdrop-filter:none!important}',
	'.qm-app .mt-terminal-output-head{background:var(--qm-terminal-head)!important;border-bottom:1px solid var(--qm-terminal-border)!important}',
	'.qm-app .mt-quick-pill{background:var(--qm-surface-2)!important;border:1px solid var(--qm-border)!important;color:var(--qm-text-soft)!important;border-radius:8px!important;font-weight:500!important;box-shadow:none!important}',
	'.qm-app .mt-quick-pill:hover{background:var(--qm-accent-soft)!important;border-color:var(--qm-accent-border)!important;color:var(--qm-accent)!important;transform:none!important;box-shadow:none!important}',

	/* SVG 图标内联颜色自动跟随令牌 */
	'.qm-app [stroke="#0072f5"],.qm-app [stroke="#2563eb"],.qm-app [stroke="#1264d8"],.qm-app [stroke="#176bc1"],.qm-app [stroke="#1a85ff"],.qm-app [stroke="#1d4ed8"],.qm-app [stroke="#087eae"],.qm-app [stroke="#07988e"]{stroke:var(--qm-accent)}',
	'.qm-app [fill="#0072f5"],.qm-app [fill="#2563eb"],.qm-app [fill="#1264d8"],.qm-app [fill="#1d4ed8"],.qm-app [fill="#07988e"]{fill:var(--qm-accent)}',
	'.qm-app [stop-color="#0072f5"],.qm-app [stop-color="#2563eb"]{stop-color:var(--qm-accent)}',
	'.qm-app [stroke="#60a5fa"],.qm-app [stroke="#38bdf8"],.qm-app [stroke="#bfdbfe"]{stroke:var(--qm-accent-2)}',
	'.qm-app [fill="#60a5fa"],.qm-app [fill="#38bdf8"]{fill:var(--qm-accent-2)}',
	'.qm-app [stroke="#10b981"],.qm-app [stroke="#059669"]{stroke:var(--qm-ok)}',
	'.qm-app [fill="#10b981"],.qm-app [fill="#059669"]{fill:var(--qm-ok)}',
	'.qm-app [stop-color="#10b981"]{stop-color:var(--qm-ok)}',
	'.qm-app [stop-color="#f59e0b"]{stop-color:var(--qm-warn)}',
	'.qm-app [stop-color="#ef4444"]{stop-color:var(--qm-danger)}',
	'.qm-app [stop-color="#94a3b8"],.qm-app [stop-color="#64748b"]{stop-color:var(--qm-text-muted)}',
	'.qm-app [stop-color="#0ea5e9"]{stop-color:var(--qm-accent-2)}',
	'.qm-app [stroke="#f59e0b"]{stroke:var(--qm-warn)}.qm-app [fill="#f59e0b"]{fill:var(--qm-warn)}',
	'.qm-app [stroke="#ef4444"],.qm-app [stroke="#dc2626"],.qm-app [stroke="#b91c1c"]{stroke:var(--qm-danger)}',
	'.qm-app [fill="#ef4444"],.qm-app [fill="#dc2626"],.qm-app [fill="#b91c1c"]{fill:var(--qm-danger)}',
	'.qm-app [stroke="#0f172a"],.qm-app [stroke="#1e293b"],.qm-app [stroke="#334155"]{stroke:var(--qm-text)}',
	'.qm-app [fill="#0f172a"],.qm-app [fill="#1e293b"],.qm-app [fill="#334155"],.qm-app [fill="#475569"]{fill:var(--qm-text)}',
	'.qm-app [stroke="#64748b"],.qm-app [stroke="#94a3b8"],.qm-app [stroke="#cbd5e1"]{stroke:var(--qm-text-muted)}',
	'.qm-app [fill="#64748b"],.qm-app [fill="#94a3b8"]{fill:var(--qm-text-muted)}',
	'.qm-app [stroke="#e2e8f0"],.qm-app [stroke="rgba(226,232,240,0.8)"]{stroke:var(--qm-border)}',
	'.qm-app [fill="#f1f5f9"],.qm-app [fill="#f8fafc"],.qm-app [fill="#e2e8f0"]{fill:var(--qm-surface-2)}',
	'.qm-app [fill="#fff"],.qm-app [fill="#ffffff"]{fill:var(--qm-surface)}'
].join('');

/* ------------------------------------------------------------------ */
/* 7) 首屏轻柔入场动画（克制 220ms）                                    */
/* ------------------------------------------------------------------ */

var CSS_ENTER = [
	'@keyframes qmFadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}',
	'.qm-enter{animation:qmFadeIn .22s ease-out backwards}'
].join('');

/* ------------------------------------------------------------------ */
/* 8) 响应式断点                                                        */
/* ------------------------------------------------------------------ */

var CSS_RESPONSIVE = [
	'@media (min-width:1280px){.qm-app{--qm-gap:16px}}',
	'@media (max-width:1024px){',
	'.qm-app{--qm-gap:14px}',
	sel(GRID_CLASSES) + '{grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))}',
	sel(HERO_CLASSES) + '{padding:16px 18px!important}',
	'}',
	'@media (max-width:820px){',
	'.qm-app{--qm-gap:12px;--qm-radius:12px}',
	'.qm-app .qm-grid,.qm-app .qm-grid-2,.qm-app .qm-grid-3,' + sel(GRID_CLASSES) + '{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}',
	sel(HERO_CLASSES) + '{flex-direction:column;align-items:flex-start;gap:12px;padding:16px!important}',
	selDesc(HERO_CLASSES, ' [class*="actions"]') + '{width:100%;flex-wrap:wrap}',
	sel(CARD_CLASSES) + '{padding:15px 16px}',
	'.qm-app .mt-control-grid,.qm-app .mt-system-grid,.qm-app .mt-net-grid,.qm-app .mt-hardware-bands,.qm-app .mt-system-thermal-form{grid-template-columns:1fr}',
	'.qm-app .mt-net-metrics,.qm-app .mtconn-facts{grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr))}',
	'.qm-app .mt-control-row,.qm-app .mt-sms-settings-row,.qm-app .mtconn-config-card .cbi-value,.qm-app .mt-diag-card .cbi-value{grid-template-columns:1fr;gap:6px}',
	'.qm-app .cbi-value{display:block;width:100%}',
	'.qm-app .cbi-value-title,.qm-app .cbi-value-field{display:block;width:100%;float:none;padding:0 0 6px}',
	'.qm-app .cbi-input-text,.qm-app .cbi-input-select,.qm-app select,.qm-app textarea,.qm-app input[type="text"],.qm-app input[type="password"]{width:100%;min-height:38px}',
	'.qm-app .btn,.qm-app .cbi-button{min-height:38px}',
	'.qm-app table{display:block;width:100%;overflow-x:auto}',
	'.qm-hide-sm{display:none}.qm-only-sm{display:initial}',
	'}',
	'@media (max-width:560px){',
	'.qm-app{--qm-gap:10px;--qm-radius:12px;--qm-maxw:100%}',
	'.qm-app .qm-grid,.qm-app .qm-grid-2,.qm-app .qm-grid-3,' + sel(GRID_CLASSES) + '{grid-template-columns:1fr}',
	sel(CARD_CLASSES) + '{padding:14px}',
	'.qm-app .qm-card-head,' + sel(ROW_CLASSES) + '{gap:8px}',
	'.qm-app .qm-stat-val{font-size:18px}',
	'.qm-app .qm-btn,' + sel(BTN_CLASSES) + '{width:100%;min-height:40px}',
	'.qm-app .qm-scroll{max-height:280px}',
	'.qm-app .qm-kv-val,' + sel(VAL_CLASSES) + '{text-align:right}',
	'}',
	'@media (prefers-reduced-motion:reduce){.qm-app *{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important}}'
].join('');

var CSS_NAV_TABS = [
	'.qm-app #tabmenu a.qm-tab-link{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;text-decoration:none;transition:color .14s ease,background-color .14s ease}',
	'.qm-app #tabmenu a.qm-tab-link .qm-tab-icon{display:block;width:15px;height:15px;flex:none;opacity:.82;pointer-events:none}',
	'.qm-app #tabmenu a.qm-tab-link:hover .qm-tab-icon,.qm-app #tabmenu li.active a.qm-tab-link .qm-tab-icon{opacity:1}',
	'.qm-app #tabmenu a.qm-tab-link:hover{background:var(--qm-accent-soft);border-radius:6px;text-decoration:none}',
	'@media(max-width:680px){.qm-app #tabmenu{overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch}.qm-app #tabmenu ul.tabs{display:flex;flex-wrap:nowrap;min-width:max-content}.qm-app #tabmenu a.qm-tab-link{gap:5px;min-height:38px}}'
].join('');

var CSS_PAGE_TITLES = [
	'.qm-app h2.qm-page-title{display:flex;align-items:center;gap:9px;min-width:0;max-width:100%;',
	'margin:0 0 4px!important;padding:0!important;border:0!important;text-indent:0!important;',
	'font-size:19px!important;font-weight:700;line-height:1.35;letter-spacing:-.02em;',
	'white-space:normal;overflow:visible;text-overflow:clip;background:none!important;',
	'-webkit-text-fill-color:currentColor!important}',
	'.qm-app h2.qm-page-title::before,.qm-app h2.qm-page-title::after{content:none!important;display:none!important}',
	'.qm-app h2.qm-page-title>.qm-page-title-icon{display:block;width:20px;height:20px;flex:0 0 20px;',
	'margin:0!important;padding:0!important;stroke:var(--qm-accent);pointer-events:none}',
	'.qm-app .qm-page-title-text{min-width:0;overflow-wrap:anywhere}',
	'@media(max-width:560px){.qm-app h2.qm-page-title{font-size:17px!important;gap:7px}}'
].join('');

var QM_CSS = [ CSS_TOKENS, CSS_PALETTES, CSS_BASE, CSS_COMPONENTS, CSS_LEGACY, CSS_ENTER, CSS_APPEARANCE, CSS_RESPONSIVE, CSS_NAV_TABS, CSS_PAGE_TITLES ].join('\n');

/* ------------------------------------------------------------------ */
/* 9) 运行时：注入 + 明暗探测 + 导航图标                                 */
/* ------------------------------------------------------------------ */

var STYLE_ID = 'qm-ui-theme';
var APPEARANCE_KEY = 'qmodem-generic-appearance';
var appearanceCache = null;

function normalizeAppearance(value) {
	value = value && typeof value === 'object' ? value : {};
	function hex(v, fallback) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fallback; }
	return {
		palette: PALETTES.some(function(p) { return p.id === value.palette; }) ? value.palette : 'follow',
		tone: [ 'auto', 'light', 'dark' ].indexOf(value.tone) !== -1 ? value.tone : 'auto',
		customStart: hex(value.customStart, '#2563eb'),
		customEnd: hex(value.customEnd, '#0284c7')
	};
}

function getAppearance() {
	if (!appearanceCache) {
		var saved;
		try { saved = JSON.parse(window.localStorage.getItem(APPEARANCE_KEY)); } catch (e) {}
		appearanceCache = normalizeAppearance(saved);
	}
	return Object.assign({}, appearanceCache);
}

function setAppearance(value) {
	appearanceCache = normalizeAppearance(value);
	var persisted = false;
	try {
		window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearanceCache));
		persisted = true;
	} catch (e) {}
	apply();
	return persisted;
}

function injectOnce() {
	if (typeof document === 'undefined' || !document.createElement || !document.getElementById)
		return;
	var mount = document.head || document.documentElement;
	if (!mount || document.getElementById(STYLE_ID))
		return;
	var style = document.createElement('style');
	style.id = STYLE_ID;
	style.type = 'text/css';
	style.appendChild(document.createTextNode(QM_CSS));
	mount.appendChild(style);
}

function luminance(value) {
	if (!value)
		return null;
	var str = String(value).trim();
	if (!str || str === 'transparent')
		return null;
	var m = str.match(/rgba?\(\s*(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)(?:\s*[,\/]\s*([0-9.]+%?))?/i);
	if (m) {
		if (m[4] !== undefined) {
			var a = String(m[4]).indexOf('%') >= 0 ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
			if (!isNaN(a) && a < 0.1)
				return null;
		}
		return (0.299 * parseFloat(m[1]) + 0.587 * parseFloat(m[2]) + 0.114 * parseFloat(m[3])) / 255;
	}
	m = str.match(/^#([0-9a-f]{3})$/i);
	if (m) {
		var h = m[1];
		return (0.299 * parseInt(h[0] + h[0], 16) + 0.587 * parseInt(h[1] + h[1], 16) +
			0.114 * parseInt(h[2] + h[2], 16)) / 255;
	}
	m = str.match(/^#([0-9a-f]{6})$/i);
	if (m) {
		var n = parseInt(m[1], 16);
		return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
	}
	return null;
}

function detectTone() {
	var dark = false, decided = false;
	try {
		var htmlEl = document.documentElement;
		var bodyEl = document.body;
		var darkAttr = (htmlEl && (htmlEl.getAttribute('data-argon-mode') || htmlEl.getAttribute('data-darkmode') || htmlEl.getAttribute('data-theme') || htmlEl.getAttribute('data-bs-theme') || htmlEl.getAttribute('data-color-scheme'))) ||
			(bodyEl && (bodyEl.getAttribute('data-argon-mode') || bodyEl.getAttribute('data-darkmode') || bodyEl.getAttribute('data-theme') || bodyEl.getAttribute('data-bs-theme') || bodyEl.getAttribute('data-color-scheme'))) || '';
		var attrLower = String(darkAttr).toLowerCase();
		if (attrLower === 'true' || attrLower === 'dark') {
			dark = true;
			decided = true;
		} else if (attrLower === 'false' || attrLower === 'light') {
			dark = false;
			decided = true;
		}
		if (!decided && htmlEl && htmlEl.classList && (htmlEl.classList.contains('dark') || htmlEl.classList.contains('dark-mode') || htmlEl.classList.contains('theme-dark'))) {
			dark = true;
			decided = true;
		}
		if (!decided && bodyEl && bodyEl.classList && (bodyEl.classList.contains('dark') || bodyEl.classList.contains('dark-mode') || bodyEl.classList.contains('theme-dark'))) {
			dark = true;
			decided = true;
		}
		if (!decided && typeof window.getComputedStyle === 'function') {
			/* 优先检测实际渲染出来的容器背景色（避免 Argon v2.3 等主题在深色模式下 :root 仍残留浅色 --background-color） */
			var probes = [];
			if (typeof document.querySelector === 'function') {
				var mainRight = document.querySelector('.main-right');
				if (mainRight) probes.push(mainRight);
				var mainContent = document.querySelector('#maincontent');
				if (mainContent) probes.push(mainContent);
			}
			if (bodyEl) probes.push(bodyEl);
			if (htmlEl) probes.push(htmlEl);
			var lum = null;
			for (var i = 0; i < probes.length && lum === null; i++) {
				var cs = window.getComputedStyle(probes[i]);
				if (cs) lum = luminance(cs.backgroundColor || '');
			}
			if (lum === null) {
				var bodyStyle = bodyEl ? window.getComputedStyle(bodyEl) : null;
				var root = htmlEl ? window.getComputedStyle(htmlEl) : null;
				var themeVar = (bodyStyle && (bodyStyle.getPropertyValue('--background-color-normal') || '').trim()) ||
					(root && (root.getPropertyValue('--background-color-normal') || '').trim()) ||
					(bodyStyle && (bodyStyle.getPropertyValue('--background-color-high') || '').trim()) ||
					(root && (root.getPropertyValue('--background-color-high') || '').trim()) ||
					(root && (root.getPropertyValue('--background-color') || '').trim()) || '';
				lum = luminance(themeVar);
			}
			if (lum !== null) {
				dark = lum < 0.5;
				decided = true;
			}
		}
	} catch (e) {}

	if (!decided && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
		dark = true;

	return dark ? 'dark' : 'light';
}

var ICON_PATHS = {
	status: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
	connection: 'M7 3v14m-4-4 4 4 4-4M17 21V7m-4 4 4-4 4 4',
	network: 'M12 21V10m-4 11h8M10 14l2-5 2 5M5 7a10 10 0 0 1 14 0M2 4a14 14 0 0 1 20 0',
	sms: 'M20 11.5a8 8 0 0 1-8 8c-1.4 0-2.7-.3-3.9-.9L3 21l1.7-5.1A8 8 0 1 1 20 11.5zM8 11h8m-8 3h5',
	system: 'M8 2h6l5 5v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a3 3 0 0 1 3-3zM9 12h6v6H9zM12 12v6',
	advanced: 'M3 6h10m4 0h4M3 18h4m4 0h10M13 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
	settings: 'M4 5h16v14H4zM8 9h8M8 15h8M10 7v4M14 13v4',
	terminal: 'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM7 8l4 4-4 4M13 16h4'
};
var tabIconObserver = null, tabIconReadyListener = false, hostToneObserver = null, toneListenersBound = false;

function icon(kind, className) {
	var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	var attrs = { 'class': className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
		'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
		'aria-hidden': 'true', focusable: 'false' };
	Object.keys(attrs).forEach(function(key) { svg.setAttribute(key, attrs[key]); });
	var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
	path.setAttribute('d', ICON_PATHS[kind] || ICON_PATHS.status);
	svg.appendChild(path);
	return svg;
}

function pageTitle(kind, label, className) {
	var title = document.createElement('h2');
	title.setAttribute('class', 'qm-page-title' + (className ? ' ' + className : ''));
	title.appendChild(icon(kind, 'qm-page-title-icon'));
	var text = document.createElement('span');
	text.setAttribute('class', 'qm-page-title-text');
	(Array.isArray(label) ? label : [ label ]).forEach(function(value) {
		if (value != null) text.appendChild(value.nodeType ? value : document.createTextNode(String(value)));
	});
	title.appendChild(text);
	return title;
}

function decorateNavTabs() {
	if (!document.querySelectorAll || !document.createElementNS) return;
	var links = document.querySelectorAll('#tabmenu a[href]');
	for (var i = 0; i < links.length; i++) {
		var a = links[i], href = a.getAttribute('href') || '';
		var match = href.match(/\/admin\/modem\/qmodem-generic\/(status|connection|network|sms|system|advanced|settings|terminal)\/?(?:[?#]|$)/);
		if (!match || (a.querySelector && a.querySelector('svg.qm-tab-icon'))) continue;
		a.insertBefore(icon(match[1], 'qm-tab-icon'), a.firstChild);
		if (a.classList) a.classList.add('qm-tab-link');
	}
}

function ensureNavTabIcons() {
	if (!document.querySelectorAll || !document.createElementNS) return;
	decorateNavTabs();
	var tabmenu = document.getElementById('tabmenu');
	if (tabmenu && !tabIconObserver && typeof MutationObserver !== 'undefined') {
		tabIconObserver = new MutationObserver(function() { decorateNavTabs(); });
		tabIconObserver.observe(tabmenu, { childList: true, subtree: true });
	} else if (!tabmenu && !tabIconReadyListener && document.addEventListener && document.readyState === 'loading') {
		tabIconReadyListener = true;
		document.addEventListener('DOMContentLoaded', ensureNavTabIcons, { once: true });
	}
}

function apply() {
	try {
		if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.head && !window._qmodem_css_injected) {
			window._qmodem_css_injected = true;
			var link = document.createElement('link');
			link.rel = 'stylesheet';
			link.href = '/luci-static/resources/qmodem-generic/qmodem.css?v=3.1.2';
			document.head.appendChild(link);
		}
		if (typeof document === 'undefined' || !document.createElement)
			return null;
		injectOnce();
		ensureNavTabIcons();
		var body = document.body || document.documentElement;
		if (body && body.classList) {
			var appearance = getAppearance();
			var tone = appearance.tone === 'auto' ? detectTone() : appearance.tone;
			if (!body.classList.contains('qm-app')) body.classList.add('qm-app');
			var wantClass = 'qm-' + tone;
			var dropClass = tone === 'dark' ? 'qm-light' : 'qm-dark';
			if (body.classList.contains(dropClass)) body.classList.remove(dropClass);
			if (!body.classList.contains(wantClass)) body.classList.add(wantClass);
			if (body.getAttribute('data-qm-palette') !== appearance.palette)
				body.setAttribute('data-qm-palette', appearance.palette);
			if (body.getAttribute('data-qm-tone') !== appearance.tone)
				body.setAttribute('data-qm-tone', appearance.tone);
			if (body.style && body.style.setProperty) {
				body.style.setProperty('--qm-custom-start', appearance.customStart);
				body.style.setProperty('--qm-custom-end', appearance.customEnd);
			}
		}
		if (!hostToneObserver && typeof MutationObserver !== 'undefined' && document.documentElement) {
			hostToneObserver = new MutationObserver(function() { apply(); });
			hostToneObserver.observe(document.documentElement, {
				attributes: true,
				attributeFilter: [ 'class', 'data-argon-mode', 'data-theme', 'data-darkmode', 'data-bs-theme', 'data-color-scheme', 'style' ]
			});
		}
		if (!toneListenersBound && typeof window !== 'undefined') {
			toneListenersBound = true;
			if (window.addEventListener)
				window.addEventListener('load', function() { apply(); });
			if (window.matchMedia) {
				var mq = window.matchMedia('(prefers-color-scheme: dark)');
				if (mq && mq.addEventListener)
					mq.addEventListener('change', function() { apply(); });
				else if (mq && mq.addListener)
					mq.addListener(function() { apply(); });
			}
		}
	} catch (e) {}
	return null;
}

function stylesheet() {
	apply();
	return document.createElement('div');
}

/* ------------------------------------------------------------------ */
/* 10) 组件构造 helper                                                 */
/* ------------------------------------------------------------------ */

function el(tag, cls, data, attrs) {
	var node = document.createElement(tag);
	if (cls) node.className = cls;
	if (attrs)
		for (var k in attrs)
			node.setAttribute(k, attrs[k]);
	if (data != null) {
		if (data instanceof Array)
			data.forEach(function(x) {
				if (x == null) return;
				node.appendChild(x && x.nodeType ? x : document.createTextNode(String(x)));
			});
		else if (data && data.nodeType)
			node.appendChild(data);
		else
			node.appendChild(document.createTextNode(String(data)));
	}
	return node;
}

function card(opts) {
	opts = opts || {};
	var body = [];
	if (opts.title) {
		body.push(el('div', 'qm-card-head', [
			el('div', '', [
				el('div', 'qm-card-title', opts.icon ? [ opts.icon, opts.title ] : opts.title),
				opts.sub ? el('div', 'qm-card-sub', opts.sub) : null
			].filter(Boolean)),
			opts.badge || null
		].filter(Boolean)));
	}
	if (opts.body)
		body = body.concat(opts.body instanceof Array ? opts.body : [ opts.body ]);
	if (opts.foot)
		body.push(el('div', 'qm-card-foot', opts.foot));
	apply();
	return el('section', 'qm-card' + (opts.flat ? ' is-flat' : ''), body);
}

function kv(pairs) {
	return el('div', 'qm-kv', (pairs || []).map(function(p) {
		return el('div', 'qm-kv-row', [
			el('span', 'qm-kv-key', p[0]),
			el('span', 'qm-kv-val', (p[1] == null || p[1] === '') ? '--' : String(p[1]))
		]);
	}));
}

function stat(label, value, sub) {
	return el('div', 'qm-stat', [
		el('span', 'qm-stat-label', label),
		el('strong', 'qm-stat-val', (value == null || value === '') ? '--' : String(value)),
		sub ? el('span', 'qm-stat-sub', sub) : null
	].filter(Boolean));
}

function badge(text, tone) {
	return el('span', 'qm-badge' + (tone ? ' is-' + tone : ''), text);
}

function alertBox(text, tone) {
	return el('div', 'qm-alert' + (tone ? ' is-' + tone : ''), text);
}

function empty(text) {
	return el('div', 'qm-empty', text);
}

function progress(pct, tone) {
	var bar = el('div', 'qm-progress', el('i'));
	bar.firstChild.style.width = Math.max(0, Math.min(100, Number(pct) || 0)) + '%';
	if (tone)
		bar.firstChild.style.background = 'var(--qm-' + tone + ')';
	return bar;
}

function topology(nodes, links) {
	var children = [];
	(nodes || []).forEach(function(node, i) {
		if (i) children.push(el('div', 'qm-topology-link' + (links && links[i - 1] === false ? ' is-idle' : ''), null, { 'aria-hidden': 'true' }));
		children.push(el('div', 'qm-topology-node' + (node.ok ? ' is-ok' : ''), [
			el('span', 'qm-topology-number', [ String(i + 1).padStart(2, '0') ], { 'aria-hidden': 'true' }),
			el('div', 'qm-topology-copy', [
				el('strong', 'qm-topology-title', [ node.title ]),
				el('span', 'qm-topology-sub', [ node.sub ])
			])
		]));
	});
	return el('div', 'qm-topology', children, { 'role': 'group' });
}

try {
	if (typeof document !== 'undefined' && document.body)
		apply();
} catch (e) {}

var API = {
	css: function() { return QM_CSS; },
	apply: apply,
	stylesheet: stylesheet,
	getAppearance: getAppearance,
	setAppearance: setAppearance,
	palettes: function() { return PALETTES.map(function(p) { return Object.assign({}, p); }); },
	topology: topology,
	pageTitle: pageTitle,
	detectTone: detectTone,
	card: card,
	kv: kv,
	stat: stat,
	badge: badge,
	alert: alertBox,
	empty: empty,
	progress: progress,
	el: el
};

if (typeof module !== 'undefined' && module.exports)
	module.exports = {
		css: QM_CSS, tokens: CSS_TOKENS, base: CSS_BASE, components: CSS_COMPONENTS,
		legacy: CSS_LEGACY, responsive: CSS_RESPONSIVE, api: API
	};

return (typeof baseclass !== 'undefined' && baseclass && baseclass.extend) ? baseclass.extend(API) : API;

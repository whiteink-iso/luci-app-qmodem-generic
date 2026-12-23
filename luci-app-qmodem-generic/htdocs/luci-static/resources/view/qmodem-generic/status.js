'use strict';
'require view';
'require poll';
'require uci';
'require ui';
'require qmodem-generic.controls as controls';
'require qmodem-generic.theme as theme';
/* global L */

/*
 * QModem Generic — 现代极简网管总览页 (Overview Dashboard)
 *
 * 数据约定：全部数值直连 QModem 官方 ubus（qmodem）与 netifd 实时计数，
 * 缺失字段如实隐藏或显示 '--'，绝不伪造数据。
 *   - 实时速率：每 1s 读取物理网卡内核计数差值。
 *   - 射频走势：每 10s 采样 cell_info，支持按 RSRP / SINR / RSRQ 独立量纲查看。
 *   - 邻区列表：首屏渲染后异步获取 get_neighborcell。
 */

return view.extend({
	section: null,
	activeChartKey: 'rsrp',

	load: function() {
		var self = this;
		return controls.bootstrap().then(function(ctx) {
			self.section = ctx.section;
			self.modems = (ctx && ctx.sections) || [];
			return { section: ctx.section, errors: [] };
		});
	},

	collectData: function(section) {
		var self = this, errors = [];
		section = section || this.section || 'modem1';
		var COLLECT_TIMEOUT = 20000;

		function guard(promise, label, fallback, timeoutMs) {
			var timer = null;
			var timeout = Promise.resolve(promise).then(function(v) {
				if (timer) { clearTimeout(timer); timer = null; }
				return v;
			}, function(err) {
				if (timer) { clearTimeout(timer); timer = null; }
				throw err;
			});
			return Promise.race([
				timeout,
				new Promise(function(resolve, reject) {
					timer = setTimeout(function() {
						reject(new Error('timeout after ' + (timeoutMs || COLLECT_TIMEOUT) + 'ms'));
					}, timeoutMs || COLLECT_TIMEOUT);
				})
			]).catch(function(err) {
				errors.push(label + ': ' + ((err && err.message) || String(err)));
				return fallback;
			});
		}

		if (!section)
			return { section: null, errors: errors };

		var apn = '';
		try { apn = uci.get('qmodem', section, 'apn') || ''; } catch (e) { apn = ''; }

		return Promise.all([
			guard(controls.getBaseInfo(section), _('模组'), []),
			guard(controls.getCellInfo(section), _('射频小区'), []),
			guard(controls.getSimInfo(section), _('SIM 卡与订阅'), []),
			guard(controls.getConnectStatus(section), _('拨号'), []),
			guard(controls.getDns(section), 'DNS', {}),
			guard(controls.getUsageStats(section), _('流量统计'), { available: 0 }),
			guard(controls.getCurrentBand(section), _('载波聚合状态'), { cells: [] }),
			guard(controls.getInterfaceStatus(section), _('移动 IP'), {}),
			guard(controls.getNetworkInfo(section), _('网络'), [])
		]).then(function(r) {
			var iface = r[7] || {};
			var ifname = iface.interface || '';
			var devName = iface.l3_device || iface.device || '';
			var usage = r[5] || {};
			var netdev = (usage && usage.netdev) || devName || '';
			var devPromise = netdev
				? guard(controls.getDeviceStatus(netdev), _('设备状态'), {})
				: Promise.resolve({});
			return devPromise.then(function(devStatus) {
				var allInfo = [].concat(r[0] || [], r[1] || [], r[2] || [], r[8] || []);
				return {
					section: section,
					ifname: ifname,
					apn: apn,
					base: r[0],
					cell: r[1],
					sim: r[2],
					conn: r[3],
					dns: r[4],
					usage: usage,
					currentBand: r[6],
					iface: iface,
					net: r[8],
					netdev: netdev,
					devStatus: devStatus,
					allInfo: allInfo,
					errors: errors
				};
			});
		});
	},

	parseStatus: function(res) {
		res = res || {};
		var find = controls.findEntry;
		var base = res.base || [], cell = res.cell || [], sim = res.sim || [],
			conn = res.conn || [], net = res.net || [];
		var iface = res.iface || {};

		function mbpsToKbps(v) {
			if (!controls.hasValue(v)) return null;
			var n = parseFloat(v);
			return isFinite(n) && n > 0 ? Math.round(n * 1024) : null;
		}

		var qosInfo = {
			qci: find(net, 'QCI'),
			five_qi: find(net, '5QI'),
			downlink_rate_kbps: mbpsToKbps(find(net, 'AMBR DL') || find(net, 'Downlink AMBR')),
			uplink_rate_kbps: mbpsToKbps(find(net, 'AMBR UL') || find(net, 'Uplink AMBR')),
			apn: this.cleanText(find(net, 'APN') || '')
		};

		var data = {};
		data.model = this.cleanText(
			find(base, 'model') || find(base, 'name') ||
			find(base, 'Model') || find(base, 'Model Name') ||
			find(base, 'product') || find(base, 'Product') || '');
		data.manufacturer = this.cleanText(
			find(base, 'manufacturer') || find(base, 'Manufacturer') ||
			find(base, 'vendor') || find(base, 'Vendor') || '');
		data.revision = this.cleanText(
			find(base, 'revision') || find(base, 'Revision') ||
			find(base, 'firmware') || find(base, 'Firmware') || '');
		data.imei = this.cleanText(
			find(base, 'imei') || find(base, 'IMEI') ||
			find(sim, 'imei') || find(sim, 'IMEI') || '');
		data.at_port = this.cleanText(
			find(base, 'at_port') || find(base, 'port') || '');

		data.temperature = this.cleanText(
			find(base, 'temperature') || find(cell, 'temperature') ||
			find(base, 'Temperature') || find(cell, 'Temperature') || '');
		var tMatch = data.temperature.match(/-?\d+(?:\.\d+)?/);
		data.temperature = tMatch ? tMatch[0] : '';
		if (data.temperature && /^-?999(\.0+)?$/.test(data.temperature))
			data.temperature = '';

		data.mcc = this.cleanText(find(cell, 'MCC') || find(net, 'MCC') || '');
		data.mnc = this.cleanText(find(cell, 'MNC') || find(net, 'MNC') || '');

		data.sysmode_detail = this.cleanText(
			find(cell, 'network_mode') || find(cell, 'Mode') ||
			find(cell, 'Network Mode') || find(net, 'network_mode') ||
			find(net, 'Network Mode') || find(net, 'RAT') ||
			find(base, 'Network Type') || '');

		data.pci = this.cleanText(find(cell, 'Physical Cell ID') || find(cell, 'PCI') || find(cell, 'pci') || '');
		data.tac = this.cleanText(find(cell, 'TAC') || '');
		data.cell_id = this.cleanText(find(cell, 'Cell ID') || find(cell, 'cell_id') || '');
		data.arfcn = this.cleanText(find(cell, 'ARFCN') || find(cell, 'arfcn') || '');
		data.band = this.cleanText(find(cell, 'Band') || find(cell, 'band') || '');
		data.ul_bw = this.cleanText(find(cell, 'UL Bandwidth') || find(cell, 'ul_bw') || '');
		data.dl_bw = this.cleanText(find(cell, 'DL Bandwidth') || find(cell, 'dl_bw') || '');
		data.rxlev = this.cleanText(find(cell, 'RxLev') || find(cell, 'rxlev') || '');

		function pickEntry(list, keys) {
			for (var i = 0; i < keys.length; i++) {
				var v = find(list, keys[i]);
				if (controls.hasValue(v)) return v;
			}
			return '';
		}

		var rawRsrp = pickEntry(cell, ['RSRP', 'rsrp', 'Primary RSRP', 'SS-RSRP']);
		data.rsrp = controls.hasValue(rawRsrp) ? String(rawRsrp).trim() : '';

		var rawRsrq = pickEntry(cell, ['RSRQ', 'rsrq', 'Primary RSRQ', 'SS-RSRQ']);
		data.rsrq = controls.hasValue(rawRsrq) ? String(rawRsrq).trim() : '';

		var rawSinr = pickEntry(cell, ['SINR', 'sinr', 'Primary SINR', 'SS-SINR']);
		data.sinr = controls.hasValue(rawSinr) ? String(rawSinr).trim() : '';

		data.sim = this.cleanText(
			find(sim, 'SIM Status') || find(sim, 'sim_status') ||
			find(sim, 'Status') || find(sim, 'status') || '');
		data.iccid = this.cleanText(find(sim, 'ICCID') || find(sim, 'iccid') || '');
		data.imsi = this.cleanText(find(sim, 'IMSI') || find(sim, 'imsi') || '');
		data.phone_number = this.cleanText(
			find(sim, 'Phone Number') || find(sim, 'phone_number') ||
			find(sim, 'MSISDN') || find(sim, 'msisdn') ||
			find(net, 'SIM Number') || find(net, 'MSISDN') || '');

		var rawOperator = this.cleanText(
			find(sim, 'ISP') || find(sim, 'operator') || find(sim, 'Operator') ||
			find(base, 'ISP') || find(net, 'ISP') || find(net, 'operator') || find(cell, 'ISP') || '');
		var opInfo = controls.operatorInfo ? controls.operatorInfo(rawOperator, data.mcc, data.mnc) : null;
		data.operator_name = ((data.mcc && data.mnc) || rawOperator)
			? ((opInfo && opInfo.name) || rawOperator)
			: '';

		data.active_apn = this.cleanText(res.apn || qosInfo.apn || find(net, 'APN') || find(sim, 'APN') || '');
		data.network_interface = res.ifname || '';
		data.qosInfo = qosInfo;
		data.reachable = (base.length || cell.length) ? '1' : '0';
		data.connected = controls.evalConnectionStatus({ conn: conn, base: base, iface: iface }).connected ? '1' : '0';

		function firstAddr(list) {
			return (Array.isArray(list) && list[0] && list[0].address) ? String(list[0].address) : '';
		}
		data.ipv4 = firstAddr(iface['ipv4-address']);
		data.ipv6 = firstAddr(iface['ipv6-address']);
		data.ipv4_prefix = (Array.isArray(iface['ipv4-address']) && iface['ipv4-address'][0] && iface['ipv4-address'][0].mask != null)
			? String(iface['ipv4-address'][0].mask) : '';
		data.has_v4 = Array.isArray(iface['ipv4-address']) && iface['ipv4-address'].length > 0;
		data.has_v6 = (Array.isArray(iface['ipv6-address']) && iface['ipv6-address'].length > 0) ||
			(Array.isArray(iface['ipv6-prefix']) && iface['ipv6-prefix'].length > 0);

		var gw = '';
		if (Array.isArray(iface.route)) {
			iface.route.forEach(function(rt) {
				if (!gw && rt && (rt.target === '0.0.0.0' || rt.target === '::') && rt.nexthop)
					gw = String(rt.nexthop);
			});
		}
		data.gateway = gw;
		data.mtu = (res.devStatus && res.devStatus.mtu != null) ? String(res.devStatus.mtu) : '';

		var cbRaw = res.currentBand || {};
		var cbInner = (cbRaw.current_band && typeof cbRaw.current_band === 'object') ? cbRaw.current_band : cbRaw;
		var cells = Array.isArray(cbInner.cells) ? cbInner.cells : [];
		var pcc = null, scc = [];
		cells.forEach(function(c) {
			if (!c) return;
			var role = String(c.role || '').toLowerCase();
			if (role === 'pcc' && !pcc) pcc = c;
			else if (role === 'scc') scc.push(c);
		});
		data.pcc = pcc;
		data.scc = scc;
		if (pcc && pcc.band_name)
			data.band = this.cleanText(pcc.band_name) || data.band;
		data.band_display = this.bandDisplay(data.sysmode_detail, data.band);

		var nb = (res.neighbor && res.neighbor.neighborcell) || {};
		data.neighbors_nr = Array.isArray(nb.NR) ? nb.NR : [];
		data.neighbors_lte = Array.isArray(nb.LTE) ? nb.LTE : [];

		data.netdev = res.netdev || '';
		var stats = (res.devStatus && res.devStatus.statistics) || {};
		data.total_rx_bytes = (stats.rx_bytes != null) ? Number(stats.rx_bytes) :
			(res.usage && res.usage.total_rx_bytes != null ? Number(res.usage.total_rx_bytes) : null);
		data.total_tx_bytes = (stats.tx_bytes != null) ? Number(stats.tx_bytes) :
			(res.usage && res.usage.total_tx_bytes != null ? Number(res.usage.total_tx_bytes) : null);

		return data;
	},

	cleanText: function(raw) {
		if (!controls.hasValue(raw)) return '';
		return String(raw).replace(/[\x00-\x1f\x7f]+/g, '').trim();
	},

	subscriptionRate: function(qosInfo) {
		qosInfo = qosInfo || {};
		var down = Number(qosInfo.downlink_rate_kbps != null ? qosInfo.downlink_rate_kbps : qosInfo.downlink_rate);
		var up = Number(qosInfo.uplink_rate_kbps != null ? qosInfo.uplink_rate_kbps : qosInfo.uplink_rate);
		down = isFinite(down) && down > 0 ? down : null;
		up = isFinite(up) && up > 0 ? up : null;
		if (down == null && up == null)
			return null;
		return _('下行 %s / 上行 %s').format(
			down != null ? controls.formatRate(down) : '--',
			up != null ? controls.formatRate(up) : '--'
		);
	},

	infoRow: function(label, value, id, allowPending) {
		var pending = !controls.hasValue(value);
		if (pending && !(id && allowPending))
			return null;
		return controls.element('div', { 'class': 'qm-detail-row' }, [
			controls.element('span', { 'class': 'qm-detail-k' }, label),
			controls.element('strong', { 'class': 'qm-detail-v', 'id': id || null }, pending ? '…' : String(value))
		]);
	},

	qosExplain: function(qosInfo) {
		qosInfo = qosInfo || {};
		var parts = [
			this.qosLevel(qosInfo.qci, 'QCI'),
			this.qosLevel(qosInfo.five_qi, '5QI')
		].filter(function(text) { return text !== ''; });
		return { label: parts.join(' / ') };
	},

	qosLevel: function(value, prefix) {
		if (!controls.hasValue(value)) return '';
		var n = Number(value);
		if (!isFinite(n) || n <= 0) return '';
		return prefix + ' ' + Math.round(n);
	},

	rateText: function(bytesPerSec) {
		var b = Number(bytesPerSec);
		if (!isFinite(b) || b < 0) return '--';
		return controls.formatRate((b * 8) / 1024);
	},

	bandDisplay: function(sysmodeDetail, band) {
		if (!controls.hasValue(band)) return '';
		var sysU = String(sysmodeDetail || '').toUpperCase();
		var rat = '';
		if (sysU.indexOf('NR') >= 0 || sysU.indexOf('5G') >= 0) rat = 'NR';
		else if (sysU.indexOf('LTE') >= 0 || sysU.indexOf('4G') >= 0) rat = 'LTE';
		var s = String(band).trim();
		if (/^[nN]?[0-9]+$/.test(s))
			return rat === 'LTE' ? 'LTE B' + s.replace(/^[nNbB]/, '') : 'NR n' + s.replace(/^[nNbB]/, '');
		if (/^[Bb][0-9]+$/.test(s))
			return rat === 'LTE' ? 'LTE ' + s.toUpperCase() : 'NR n' + s.slice(1);
		return s;
	},

	render: function(res) {
		var self = this;
		res = res || {};
		var enter = !self.painted;
		self.painted = true;
		theme.apply();

		var E = controls.element;
		var data = this.parseStatus(res);
		if (res && res.cell)
			self._dataReady = true;
		var connected = data.connected === '1';
		var rsrpNum = parseFloat(data.rsrp);
		var hasRsrp = !isNaN(rsrpNum);

		var caText = data.pcc
			? ('PCC ' + (data.pcc.band_name || data.pcc.band || '--') +
				(data.scc.length ? ' + SCC ' + data.scc.map(function(c) { return (c.band_name || c.band || '--'); }).join(' / ') : ''))
			: '';

		var modems = self.modems || (controls.getModemSectionsSync ? controls.getModemSectionsSync() : []);
		var modemBar = (controls.renderModemBar && modems.length > 0) ? controls.renderModemBar(modems, res.section, function(id) {
			controls.setStoredSection(id);
			window.location.reload();
		}) : null;

		function svgIcon(name) {
			var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
			svg.setAttribute('viewBox', '0 0 24 24');
			svg.setAttribute('fill', 'none');
			svg.setAttribute('stroke', 'currentColor');
			svg.setAttribute('stroke-width', '1.9');
			svg.setAttribute('stroke-linecap', 'round');
			svg.setAttribute('stroke-linejoin', 'round');
			svg.setAttribute('aria-hidden', 'true');
			var paths = {
				signal: '<path d="M2 20h20M6 16v4M10 12v8M14 8v12M18 4v16"/>',
				globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5a14.5 14.5 0 0 1 3.8 9.5 14.5 14.5 0 0 1-3.8 9.5 14.5 14.5 0 0 1-3.8-9.5 14.5 14.5 0 0 1 3.8-9.5z"/>',
				activity: '<path d="M22 12h-4l-3 8L9 4l-3 8H2"/>',
				sim: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><rect x="9" y="10" width="6" height="6" rx="1"/>',
				tower: '<path d="M12 21V9"/><path d="m9 21 3-8 3 8"/><path d="M8.5 12.5a5 5 0 0 1 7 0"/><path d="M5.5 9.5a9.2 9.2 0 0 1 13 0"/>',
				refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.5 15a9 9 0 1 1-2.2-9.4L23 10"/>',
				list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>'
			};
			svg.innerHTML = paths[name] || '<circle cx="12" cy="12" r="9"/>';
			return svg;
		}

		function copyableFact(label, val, id, wide) {
			var has = controls.hasValue(val);
			var valEl = E('span', {
				'class': 'qm-net-fact-v' + (has ? ' is-copyable' : ''),
				'id': id || null,
				'title': has ? (String(val) + '（点击复制）') : '',
				'click': has ? function() {
					try {
						if (navigator.clipboard && navigator.clipboard.writeText) {
							navigator.clipboard.writeText(String(val));
							controls.notify(null, E('p', {}, _('已复制：') + String(val)));
						}
					} catch (e) {}
				} : null
			}, has ? String(val) : '--');
			return E('div', { 'class': 'qm-net-fact' + (wide ? ' is-wide' : '') }, [
				E('span', { 'class': 'qm-net-fact-k' }, label),
				valEl
			]);
		}

		function liveSparkline(box, samples, color, emptyLabel) {
			if (!box) return;
			if (!samples || samples.length < 2) {
				box.innerHTML = '<span style="font-size:11px;color:var(--qm-text-muted);white-space:nowrap;">' + (emptyLabel || '采样中…') + '</span>';
				return;
			}
			var minV = Math.min.apply(null, samples);
			var maxV = Math.max.apply(null, samples);
			var range = (maxV - minV) || Math.max(1, maxV * 0.25);
			var pts = [], w = 96, h = 32;
			for (var i = 0; i < samples.length; i++) {
				var x = (i / (samples.length - 1)) * w;
				var y = h - 4 - ((samples[i] - minV) / range) * (h - 8);
				pts.push(x.toFixed(1) + ' ' + y.toFixed(1));
			}
			var pathD = 'M ' + pts.join(' L ');
			var gradId = 'qm-sp-' + (box.id || 'x');
			box.innerHTML =
				'<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' +
				'<defs><linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">' +
				'<stop offset="0%" stop-color="' + color + '" stop-opacity="0.26"/>' +
				'<stop offset="100%" stop-color="' + color + '" stop-opacity="0.0"/>' +
				'</linearGradient></defs>' +
				'<path d="' + pathD + ' L ' + w + ' ' + h + ' L 0 ' + h + ' Z" fill="url(#' + gradId + ')"/>' +
				'<path d="' + pathD + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' +
				'</svg>';
		}

		function buildNeighborTableInto(box, nbData) {
			if (!box) return;
			var nr = (nbData && Array.isArray(nbData.NR)) ? nbData.NR : [];
			var lte = (nbData && Array.isArray(nbData.LTE)) ? nbData.LTE : [];
			var rows = [];
			function pick(c, keys) {
				for (var i = 0; i < keys.length; i++) {
					if (c[keys[i]] != null && c[keys[i]] !== '') return String(c[keys[i]]);
				}
				return '--';
			}
			function addRows(list, rat) {
				list.forEach(function(c) {
					if (!c || (c.pci == null && c.arfcn == null && c.earfcn == null)) return;
					rows.push(E('tr', {}, [
						E('td', {}, E('span', { 'class': 'qm-ov-tag' + (rat === 'NR' ? ' is-accent' : '') }, rat)),
						E('td', {}, pick(c, ['pci'])),
						E('td', {}, pick(c, ['arfcn', 'earfcn'])),
						E('td', {}, pick(c, ['band', 'band_name'])),
						E('td', {}, pick(c, ['ss_rsrp', 'rsrp'])),
						E('td', {}, pick(c, ['ss_sinr', 'sinr']))
					]));
				});
			}
			addRows(nr, 'NR');
			addRows(lte, 'LTE');

			if (!rows.length) {
				box.replaceChildren(E('div', { 'class': 'qm-empty', 'style': 'padding:18px 8px;' }, '当前模组未上报邻区信息'));
				return;
			}
			var table = E('table', { 'class': 'qm-nb-table' }, [
				E('thead', {}, E('tr', {}, [
					E('th', {}, '制式'), E('th', {}, 'PCI'), E('th', {}, '频点'),
					E('th', {}, '频段'), E('th', {}, 'RSRP'), E('th', {}, 'SINR')
				])),
				E('tbody', {}, rows)
			]);
			box.replaceChildren(E('div', { 'class': 'qm-table-wrap' }, [ table ]));
		}

		var CHART_DEFS = {
			rsrp: { label: 'RSRP', unit: 'dBm', min: -120, max: -60, color: 'var(--qm-accent)', ticks: [-60, -90, -120] },
			sinr: { label: 'SINR', unit: 'dB', min: 0, max: 35, color: 'var(--qm-ok)', ticks: [35, 18, 0] },
			rsrq: { label: 'RSRQ', unit: 'dB', min: -20, max: -3, color: 'var(--qm-warn)', ticks: [-3, -12, -20] }
		};

		function drawSignalChart() {
			var box = self._live && self._live.chart;
			if (!box) return;
			var key = self.activeChartKey || 'rsrp';
			var def = CHART_DEFS[key] || CHART_DEFS.rsrp;
			var samples = self.signalSamples || [];
			var validPts = [];
			var w = 540, h = 168, padL = 42, padR = 14, padT = 14, padB = 22;
			var cW = w - padL - padR, cH = h - padT - padB;

			if (samples.length < 2) {
				box.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:152px;font-size:12px;color:var(--qm-text-muted);">' +
					'正在等待实时采样（每 10 秒记录一次 ' + def.label + '）…</div>';
				return;
			}

			for (var i = 0; i < samples.length; i++) {
				var v = parseFloat(samples[i][key]);
				if (!isFinite(v)) continue;
				var clamped = Math.max(def.min, Math.min(def.max, v));
				var x = padL + (i / (samples.length - 1)) * cW;
				var y = padT + (1 - (clamped - def.min) / (def.max - def.min)) * cH;
				validPts.push([x, y, v]);
			}

			if (validPts.length < 2) {
				box.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:152px;font-size:12px;color:var(--qm-text-muted);">' +
					'暂无足够的 ' + def.label + ' 有效样本</div>';
				return;
			}

			var d = validPts.map(function(p, idx) {
				return (idx === 0 ? 'M ' : 'L ') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
			}).join(' ');
			var area = d + ' L ' + validPts[validPts.length - 1][0].toFixed(1) + ' ' + (padT + cH) +
				' L ' + validPts[0][0].toFixed(1) + ' ' + (padT + cH) + ' Z';
			var last = validPts[validPts.length - 1];
			var gradId = 'qm-rf-grad-' + key;

			var svg = '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:auto;display:block;">' +
				'<defs><linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">' +
				'<stop offset="0%" stop-color="' + def.color + '" stop-opacity="0.22"/>' +
				'<stop offset="100%" stop-color="' + def.color + '" stop-opacity="0.0"/>' +
				'</linearGradient></defs>';

			[0, 0.5, 1].forEach(function(ratio, idx) {
				var gy = padT + cH * ratio;
				svg += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--qm-border)" stroke-dasharray="' + (idx === 2 ? '0' : '3,3') + '"/>';
				svg += '<text x="' + (padL - 8) + '" y="' + (gy + 3.5).toFixed(1) + '" text-anchor="end" font-size="10" font-family="var(--qm-font-mono)" fill="var(--qm-text-muted)">' + def.ticks[idx] + '</text>';
			});

			svg += '<path d="' + area + '" fill="url(#' + gradId + ')"/>';
			svg += '<path d="' + d + '" fill="none" stroke="' + def.color + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
			svg += '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="3.5" fill="' + def.color + '" stroke="var(--qm-surface)" stroke-width="1.5"/>';
			svg += '<text x="' + (w - padR) + '" y="' + (h - 5) + '" text-anchor="end" font-size="10" font-family="var(--qm-font-mono)" fill="var(--qm-text-muted)">最新 ' + last[2] + ' ' + def.unit + ' · ' + validPts.length + ' 采样点</text>';
			svg += '</svg>';
			box.innerHTML = svg;
		}

		/* ================= 主容器 ================= */
		var layout = E('div', { 'class': 'mt5700-page' + (enter ? ' qm-enter' : '') });

		/* 0. 顶部极简状态条（无看板娘、无二次元背景） */
		var statusClass = connected ? 'is-ok' : (data.reachable === '1' ? 'is-warn' : 'is-danger');
		var statusLabel = connected ? '已连接' : (data.reachable === '1' ? '等待驻网' : '读取状态中…');
		var metaChips = [];
		if (data.sysmode_detail) metaChips.push(E('span', { 'class': 'qm-ov-chip', 'id': 'qm-hero-rat' }, data.sysmode_detail));
		if (data.band_display || data.band) metaChips.push(E('span', { 'class': 'qm-ov-chip', 'id': 'qm-hero-band' }, data.band_display || data.band));
		if (caText) metaChips.push(E('span', { 'class': 'qm-ov-chip', 'id': 'qm-hero-ca' }, caText));
		if (data.temperature) metaChips.push(E('span', { 'class': 'qm-ov-chip' }, data.temperature + ' °C'));

		var refreshBtn = E('button', {
			'type': 'button',
			'class': 'qm-btn',
			'click': function(ev) {
				var btn = ev.currentTarget;
				btn.disabled = true;
				self.collectData(self.section).then(function(full) {
					var live = self._live;
					if (full && live && live.root && live.root.parentNode) {
						var fresh = self.render(full);
						live.root.parentNode.replaceChild(fresh, live.root);
					}
				}).catch(function() { btn.disabled = false; });
			}
		}, [ svgIcon('refresh'), E('span', {}, '刷新') ]);

		var header = E('section', { 'class': 'qm-ov-header' }, [
			E('div', { 'class': 'qm-ov-header-left' }, [
				E('div', { 'class': 'qm-ov-title-row' }, [
					E('h2', { 'class': 'qm-ov-model', 'id': 'qm-hero-model' }, data.model || 'QModem 蜂窝模组'),
					E('span', { 'id': 'qm-hero-badge', 'class': 'qm-ov-status-pill ' + statusClass }, [
						E('span', { 'class': 'qm-ov-dot' }),
						E('span', { 'id': 'qm-hero-badge-text' }, statusLabel)
					])
				]),
				E('div', { 'class': 'qm-ov-meta-row', 'id': 'qm-hero-desc' },
					metaChips.length ? metaChips : [ E('span', { 'id': 'qm-hero-desc-text' }, '正在同步模组信息…') ]
				)
			]),
			E('div', { 'class': 'qm-ov-header-right' }, [
				modemBar,
				refreshBtn
			])
		]);
		layout.appendChild(header);

		/* 1. 核心三联卡片网格 */
		var statGrid = E('div', { 'class': 'qm-ov-grid-3' });
		layout.appendChild(statGrid);

		/* Card 1: 射频信号质量 */
		var qualLabel = hasRsrp ? (rsrpNum >= -85 ? '极优' : rsrpNum >= -95 ? '良好' : rsrpNum >= -105 ? '一般' : '较弱') : '无信号';
		var qualTone = hasRsrp ? (rsrpNum >= -85 ? 'ok' : rsrpNum >= -95 ? 'accent' : rsrpNum >= -105 ? 'warn' : 'danger') : 'muted';
		var qualColor = qualTone === 'muted' ? 'var(--qm-text-muted)' : 'var(--qm-' + qualTone + ')';
		var qualSoft = qualTone === 'muted' ? 'var(--qm-surface-2)' : 'var(--qm-' + qualTone + '-soft)';
		var activeBars = !hasRsrp ? 0 : (rsrpNum >= -80 ? 5 : rsrpNum >= -90 ? 4 : rsrpNum >= -100 ? 3 : rsrpNum >= -110 ? 2 : 1);
		var rsrpPct = hasRsrp ? Math.max(4, Math.min(100, Math.round(((rsrpNum + 120) / 55) * 100))) : 0;

		var barHeights = [10, 16, 22, 28, 34];
		var signalBars = barHeights.map(function(bh, idx) {
			return E('span', {
				'class': 'qm-sig-bar',
				'style': 'height:' + bh + 'px;background:' + (idx < activeBars ? qualColor : 'var(--qm-border)') + ';'
			});
		});

		/* 第 3 个子指标优先展示带宽或温度，避免与主读数 RSRP 重复 */
		var thirdLabel = data.dl_bw ? '下行带宽' : (data.temperature ? '芯片温度' : 'RSRP');
		var thirdVal = data.dl_bw ? data.dl_bw : (data.temperature ? data.temperature + ' °C' : ((data.rsrp || '--') + (data.rsrp ? ' dBm' : '')));

		var cardSig = E('section', { 'class': 'qm-ov-card' }, [
			E('div', { 'class': 'qm-ov-card-head' }, [
				E('div', { 'class': 'qm-ov-card-title' }, [ svgIcon('signal'), E('span', {}, '射频信号质量') ]),
				E('span', { 'class': 'qm-ov-tag is-accent', 'id': 'sig-rat-tag' }, data.sysmode_detail || '--')
			]),
			E('div', { 'class': 'qm-sig-hero' }, [
				E('div', { 'class': 'qm-sig-value-wrap' }, [
					E('div', { 'class': 'qm-sig-num-row' }, [
						E('span', { 'class': 'qm-sig-num', 'id': 'sig-rsrp-display' }, data.rsrp || '--'),
						E('span', { 'class': 'qm-sig-unit' }, data.rsrp ? 'dBm' : '')
					]),
					E('span', { 'class': 'qm-sig-quality', 'style': 'background:' + qualSoft + ';color:' + qualColor + ';' }, [
						E('span', { 'class': 'qm-ov-dot' }),
						E('span', { 'id': 'sig-quality-text' }, 'RSRP · ' + qualLabel)
					])
				]),
				E('div', { 'class': 'qm-sig-bars', 'aria-label': qualLabel }, signalBars)
			]),
			E('div', { 'class': 'qm-sig-meter' }, [
				E('div', { 'class': 'qm-sig-meter-track' }, [
					E('div', { 'class': 'qm-sig-meter-fill', 'style': 'width:' + rsrpPct + '%;background:' + qualColor + ';' })
				]),
				E('div', { 'class': 'qm-sig-meter-scale' }, [
					E('span', {}, '-120'), E('span', {}, '-95'), E('span', {}, '-65 dBm')
				])
			]),
			E('div', { 'class': 'qm-sig-metrics' }, [
				E('div', { 'class': 'qm-sig-tile' }, [
					E('span', { 'class': 'qm-sig-tile-label' }, 'RSRQ'),
					E('span', { 'class': 'qm-sig-tile-val', 'id': 'sig-sub-rsrq' }, (data.rsrq || '--') + (data.rsrq ? ' dB' : ''))
				]),
				E('div', { 'class': 'qm-sig-tile' }, [
					E('span', { 'class': 'qm-sig-tile-label' }, 'SINR'),
					E('span', { 'class': 'qm-sig-tile-val', 'id': 'sig-sub-sinr' }, (data.sinr || '--') + (data.sinr ? ' dB' : ''))
				]),
				E('div', { 'class': 'qm-sig-tile' }, [
					E('span', { 'class': 'qm-sig-tile-label' }, thirdLabel),
					E('span', { 'class': 'qm-sig-tile-val', 'id': 'sig-sub-rsrp' }, thirdVal)
				])
			])
		]);
		statGrid.appendChild(cardSig);

		/* Card 2: 网络链路状态 */
		var stackText = (data.has_v4 && data.has_v6) ? 'IPv4 / IPv6' : (data.has_v4 ? 'IPv4' : (data.has_v6 ? 'IPv6' : '--'));
		var cardNet = E('section', { 'class': 'qm-ov-card' }, [
			E('div', { 'class': 'qm-ov-card-head' }, [
				E('div', { 'class': 'qm-ov-card-title' }, [ svgIcon('globe'), E('span', {}, '网络链路状态') ]),
				E('span', { 'class': 'qm-ov-tag ' + (connected ? 'is-ok' : 'is-danger') }, [
					E('span', { 'class': 'qm-ov-dot' }),
					E('span', {}, connected ? '链路正常' : '未连接')
				])
			]),
			E('div', { 'class': 'qm-link-topo' }, [
				E('div', { 'class': 'qm-link-node' }, [
					E('div', { 'class': 'qm-link-icon' }, [ svgIcon('sim') ]),
					E('span', { 'class': 'qm-link-name' }, 'SIM 卡'),
					E('span', { 'class': 'qm-link-sub' }, data.operator_name || '--')
				]),
				E('div', { 'class': 'qm-link-wire' + (connected ? ' is-active' : '') }),
				E('div', { 'class': 'qm-link-node' }, [
					E('div', { 'class': 'qm-link-icon' + (connected ? ' is-ok' : '') }, [ svgIcon('tower') ]),
					E('span', { 'class': 'qm-link-name' }, '服务基站'),
					E('span', { 'class': 'qm-link-sub' }, data.band_display || data.band || '--')
				]),
				E('div', { 'class': 'qm-link-wire' + (connected ? ' is-active' : '') }),
				E('div', { 'class': 'qm-link-node' }, [
					E('div', { 'class': 'qm-link-icon' }, [ svgIcon('globe') ]),
					E('span', { 'class': 'qm-link-name' }, '互联网'),
					E('span', { 'class': 'qm-link-sub' }, stackText)
				])
			]),
			E('div', { 'class': 'qm-net-facts' }, [
				copyableFact('运营商', data.operator_name, 'net-val-isp'),
				copyableFact('接入频段', data.band_display || data.band, 'net-val-band'),
				copyableFact('载波聚合', caText || '--', 'net-val-ca'),
				copyableFact('WWAN IPv4', data.ipv4, 'net-val-ip'),
				data.ipv6 ? copyableFact('WWAN IPv6', data.ipv6, 'net-val-ipv6', true) : null
			])
		]);
		statGrid.appendChild(cardNet);

		/* Card 3: 实时流量与吞吐 */
		var subRateText = this.subscriptionRate(data.qosInfo);
		var qosText = this.qosExplain(data.qosInfo).label;
		var cardTraffic = E('section', { 'class': 'qm-ov-card' }, [
			E('div', { 'class': 'qm-ov-card-head' }, [
				E('div', { 'class': 'qm-ov-card-title' }, [ svgIcon('activity'), E('span', {}, '实时吞吐速率') ]),
				E('span', { 'class': 'qm-ov-tag' }, data.netdev ? (data.netdev + ' · 1s') : '实时')
			]),
			E('div', { 'class': 'qm-rate-list' }, [
				E('div', { 'class': 'qm-rate-row' }, [
					E('div', { 'class': 'qm-rate-left' }, [
						E('div', { 'class': 'qm-rate-badge is-dl' }, '\u2193'),
						E('div', {}, [
							E('div', { 'class': 'qm-rate-label' }, '下行速率'),
							E('div', { 'class': 'qm-rate-val', 'id': 'traffic-dl-rate' }, '--')
						])
					]),
					E('div', { 'id': 'sparkline-dl', 'class': 'qm-spark-box' })
				]),
				E('div', { 'class': 'qm-rate-row' }, [
					E('div', { 'class': 'qm-rate-left' }, [
						E('div', { 'class': 'qm-rate-badge is-ul' }, '\u2191'),
						E('div', {}, [
							E('div', { 'class': 'qm-rate-label' }, '上行速率'),
							E('div', { 'class': 'qm-rate-val', 'id': 'traffic-ul-rate' }, '--')
						])
					]),
					E('div', { 'id': 'sparkline-ul', 'class': 'qm-spark-box' })
				])
			]),
			(subRateText || qosText) ? E('div', { 'class': 'qm-ambr-strip' }, [
				E('span', {}, subRateText ? '签约速率 (AMBR)' : 'QoS 等级'),
				E('strong', { 'id': 'ambr-text' }, subRateText ? (qosText ? subRateText + ' · ' + qosText : subRateText) : qosText)
			]) : null,
			E('div', { 'id': 'traffic-totals', 'class': 'qm-rate-foot' }, [
				E('span', {}, '累计接收 ' + (data.total_rx_bytes != null && isFinite(data.total_rx_bytes) ? controls.formatBytes(data.total_rx_bytes) : '--')),
				E('span', {}, '累计发送 ' + (data.total_tx_bytes != null && isFinite(data.total_tx_bytes) ? controls.formatBytes(data.total_tx_bytes) : '--'))
			])
		]);
		statGrid.appendChild(cardTraffic);

		/* 2. 中部双栏核心区 */
		var midGrid = E('div', { 'class': 'qm-ov-grid-2' });
		layout.appendChild(midGrid);

		/* 左栏：分段详情卡 */
		var tabCard = E('section', { 'class': 'qm-ov-card' });
		var tabHeader = E('div', { 'class': 'qm-seg-tabs' });
		var tabPanes = {};
		var tabDefs = [
			{ id: 'tab-cell', title: '小区无线', rows: [
				['物理小区标识 (PCI)', data.pci, 'tabv-pci'],
				['绝对频点号 (ARFCN)', data.arfcn, 'tabv-arfcn'],
				['射频频段 (Band)', data.band_display || data.band, 'tabv-band'],
				['下行载波带宽 (DL BW)', data.dl_bw, 'tabv-dlbw'],
				['上行载波带宽 (UL BW)', data.ul_bw, 'tabv-ulbw'],
				['跟踪区码 (TAC)', data.tac, 'tabv-tac'],
				['小区全局标识 (Cell ID)', data.cell_id, 'tabv-cellid']
			] },
			{ id: 'tab-hw', title: '模组硬件', rows: [
				['模组型号', data.model],
				['硬件厂商', data.manufacturer],
				['固件版本', data.revision],
				['IMEI', data.imei],
				['芯片温度', data.temperature ? data.temperature + ' °C' : ''],
				['AT 控制端口', data.at_port]
			] },
			{ id: 'tab-sim', title: 'SIM 卡', rows: [
				['SIM 状态', data.sim],
				['ICCID', data.iccid],
				['IMSI', data.imsi],
				['本机号码', data.phone_number],
				['MCC / MNC', (data.mcc || data.mnc) ? (data.mcc || '--') + ' / ' + (data.mnc || '--') : ''],
				['运营商', data.operator_name]
			] },
			{ id: 'tab-apn', title: 'APN 拨号', rows: [
				['协议栈', stackText === '--' ? '' : stackText],
				['活跃 APN', data.active_apn],
				['首选 DNS', (res.dns && res.dns.ipv4_dns1) ? String(res.dns.ipv4_dns1) : ((res.dns && res.dns.ipv6_dns1) ? String(res.dns.ipv6_dns1) : '')],
				['备选 DNS', (res.dns && res.dns.ipv4_dns2) ? String(res.dns.ipv4_dns2) : ((res.dns && res.dns.ipv6_dns2) ? String(res.dns.ipv6_dns2) : '')],
				['MTU', data.mtu ? data.mtu + ' B' : ''],
				['默认网关', data.gateway]
			] }
		];

		tabDefs.forEach(function(t, idx) {
			var btn = E('button', {
				'type': 'button',
				'class': 'qm-seg-btn' + (idx === 0 ? ' active' : ''),
				'click': function() {
					for (var k in tabPanes) tabPanes[k].style.display = 'none';
					tabHeader.querySelectorAll('.qm-seg-btn').forEach(function(b) { b.classList.remove('active'); });
					tabPanes[t.id].style.display = 'block';
					btn.classList.add('active');
				}
			}, t.title);
			tabHeader.appendChild(btn);

			var paneRows = [];
			t.rows.forEach(function(r) {
				var row = self.infoRow(r[0], r[1], r[2], !self._dataReady);
				if (row) paneRows.push(row);
			});
			if (!paneRows.length) {
				paneRows.push(E('div', { 'class': 'qm-empty' }, self._dataReady ? '暂无该分组上报数据' : '正在读取模组数据…'));
			}
			var pane = E('div', { 'id': t.id, 'style': idx === 0 ? '' : 'display:none;' }, paneRows);
			tabPanes[t.id] = pane;
		});

		tabCard.appendChild(tabHeader);
		for (var k in tabPanes) tabCard.appendChild(tabPanes[k]);
		midGrid.appendChild(tabCard);

		/* 右栏：射频走势图 + 邻区表 */
		var chartTabs = E('div', { 'class': 'qm-chart-tabs' });
		['rsrp', 'sinr', 'rsrq'].forEach(function(key) {
			var def = CHART_DEFS[key];
			var curVal = data[key] ? (' ' + data[key]) : '';
			var pill = E('button', {
				'type': 'button',
				'class': 'qm-chart-pill' + (self.activeChartKey === key ? ' active' : ''),
				'data-chart-key': key,
				'click': function() {
					self.activeChartKey = key;
					chartTabs.querySelectorAll('.qm-chart-pill').forEach(function(b) {
						b.classList.toggle('active', b.getAttribute('data-chart-key') === key);
					});
					drawSignalChart();
				}
			}, [
				E('span', { 'class': 'qm-chart-dot', 'style': 'background:' + def.color + ';' }),
				E('span', { 'id': 'chart-pill-' + key }, def.label + curVal)
			]);
			chartTabs.appendChild(pill);
		});

		var chartCard = E('section', { 'class': 'qm-ov-card' }, [
			E('div', { 'class': 'qm-ov-card-head' }, [
				E('div', { 'class': 'qm-ov-card-title' }, [ svgIcon('activity'), E('span', {}, '射频信号趋势') ]),
				chartTabs
			]),
			E('div', { 'class': 'qm-chart-stage', 'id': 'sig-chart-box' }),
			E('div', { 'class': 'qm-nb-divider' }, [
				E('div', { 'class': 'qm-ov-card-head', 'style': 'margin-bottom:8px;' }, [
					E('div', { 'class': 'qm-ov-card-title' }, [ svgIcon('list'), E('span', {}, '邻区信号') ])
				]),
				E('div', { 'id': 'neighbor-box', 'style': 'font-size:12px;color:var(--qm-text-muted);' }, '正在扫描邻区…')
			])
		]);
		midGrid.appendChild(chartCard);

		/* ---- 实时轮询绑定 ---- */
		self._netdev = data.netdev || self._netdev || '';
		self._caText = caText;
		self._operator = data.operator_name || '';
		if (self.trafficDl == null) self.trafficDl = [];
		if (self.trafficUl == null) self.trafficUl = [];
		if (self.signalSamples == null) self.signalSamples = [];
		if (!self._seeded && (hasRsrp || data.rsrq || data.sinr)) {
			self._seeded = true;
			self.signalSamples.push({ rsrp: data.rsrp, sinr: data.sinr, rsrq: data.rsrq });
		}
		self._live = {
			root: layout,
			dlRate: layout.querySelector ? layout.querySelector('#traffic-dl-rate') : null,
			ulRate: layout.querySelector ? layout.querySelector('#traffic-ul-rate') : null,
			sparkDl: layout.querySelector ? layout.querySelector('#sparkline-dl') : null,
			sparkUl: layout.querySelector ? layout.querySelector('#sparkline-ul') : null,
			totals: layout.querySelector ? layout.querySelector('#traffic-totals') : null,
			chart: layout.querySelector ? layout.querySelector('#sig-chart-box') : null,
			neighborBox: layout.querySelector ? layout.querySelector('#neighbor-box') : null
		};
		liveSparkline(self._live.sparkDl, self.trafficDl, 'var(--qm-accent)', '等待采样…');
		liveSparkline(self._live.sparkUl, self.trafficUl, 'var(--qm-ok)', '等待采样…');
		drawSignalChart();

		function applyCellIdentity(c) {
			var root = self._live && self._live.root;
			if (!root || !c) return;
			function setT(id, v) {
				if (!controls.hasValue(v)) return;
				var el = root.querySelector('#' + id);
				if (el) el.textContent = String(v);
			}
			setT('sig-rat-tag', c.sysmode);
			setT('qm-hero-rat', c.sysmode);
			var bd = self.bandDisplay(c.sysmode, c.band);
			if (controls.hasValue(bd)) {
				setT('net-val-band', bd);
				setT('tabv-band', bd);
				setT('qm-hero-band', bd);
			}
			setT('tabv-pci', c.pci);
			setT('tabv-arfcn', c.arfcn);
			setT('tabv-tac', c.tac);
			setT('tabv-cellid', c.cell_id);
		}

		if (!self.pollRegistered) {
			self.pollRegistered = true;

			poll.add(function() {
				var live = self._live;
				if (!live || !live.root || !live.root.isConnected || !self._netdev) return;
				controls.getDeviceStatus(self._netdev).then(function(st) {
					live = self._live;
					if (!live || !live.root || !live.root.isConnected) return;
					var s = (st && st.statistics) || {};
					var rx = Number(s.rx_bytes), tx = Number(s.tx_bytes);
					if (!isFinite(rx) || !isFinite(tx)) return;
					var now = Date.now();
					var prev = self.lastCounters;
					if (prev && now > prev.t) {
						var dt = (now - prev.t) / 1000;
						var dlBps = Math.max(0, (rx - prev.rx) / dt);
						var ulBps = Math.max(0, (tx - prev.tx) / dt);
						if (live.dlRate) live.dlRate.textContent = self.rateText(dlBps);
						if (live.ulRate) live.ulRate.textContent = self.rateText(ulBps);
						self.trafficDl.push(dlBps / 1024);
						self.trafficUl.push(ulBps / 1024);
						if (self.trafficDl.length > 20) self.trafficDl.shift();
						if (self.trafficUl.length > 20) self.trafficUl.shift();
						liveSparkline(live.sparkDl, self.trafficDl, 'var(--qm-accent)', '等待采样…');
						liveSparkline(live.sparkUl, self.trafficUl, 'var(--qm-ok)', '等待采样…');
						if (live.totals && live.totals.children.length >= 2) {
							live.totals.children[0].textContent = '累计接收 ' + controls.formatBytes(rx);
							live.totals.children[1].textContent = '累计发送 ' + controls.formatBytes(tx);
						}
					}
					self.lastCounters = { t: now, rx: rx, tx: tx };
				}).catch(function() {});
			}.bind(this), 1);

			poll.add(function() {
				var live = self._live;
				if (!live || !live.root || !live.root.isConnected || !self.section) return;
				controls.getCellInfo(self.section).then(function(cell) {
					live = self._live;
					if (!live || !live.root || !live.root.isConnected) return;
					var find = controls.findEntry;
					var rsrp = find(cell || [], 'RSRP') || find(cell || [], 'rsrp');
					var sinr = find(cell || [], 'SINR') || find(cell || [], 'sinr');
					var rsrq = find(cell || [], 'RSRQ') || find(cell || [], 'rsrq');
					if (!controls.hasValue(rsrp) && !controls.hasValue(sinr) && !controls.hasValue(rsrq)) return;
					self.signalSamples.push({
						rsrp: controls.hasValue(rsrp) ? String(rsrp).trim() : '',
						sinr: controls.hasValue(sinr) ? String(sinr).trim() : '',
						rsrq: controls.hasValue(rsrq) ? String(rsrq).trim() : ''
					});
					if (self.signalSamples.length > 30) self.signalSamples.shift();
					drawSignalChart();

					var disp = live.root.querySelector('#sig-rsrp-display');
					var subRsrq = live.root.querySelector('#sig-sub-rsrq');
					var subSinr = live.root.querySelector('#sig-sub-sinr');
					if (disp && controls.hasValue(rsrp)) disp.textContent = String(rsrp).trim();
					if (subRsrq && controls.hasValue(rsrq)) subRsrq.textContent = String(rsrq).trim() + ' dB';
					if (subSinr && controls.hasValue(sinr)) subSinr.textContent = String(sinr).trim() + ' dB';

					var pRsrp = live.root.querySelector('#chart-pill-rsrp');
					var pSinr = live.root.querySelector('#chart-pill-sinr');
					var pRsrq = live.root.querySelector('#chart-pill-rsrq');
					if (pRsrp && controls.hasValue(rsrp)) pRsrp.textContent = 'RSRP ' + String(rsrp).trim();
					if (pSinr && controls.hasValue(sinr)) pSinr.textContent = 'SINR ' + String(sinr).trim();
					if (pRsrq && controls.hasValue(rsrq)) pRsrq.textContent = 'RSRQ ' + String(rsrq).trim();

					applyCellIdentity({
						sysmode: String(find(cell || [], 'network_mode') || find(cell || [], 'Network Mode') || '').trim(),
						band: String(find(cell || [], 'Band') || find(cell || [], 'band') || '').trim(),
						pci: String(find(cell || [], 'Physical Cell ID') || find(cell || [], 'pci') || '').trim(),
						arfcn: String(find(cell || [], 'ARFCN') || find(cell || [], 'arfcn') || '').trim(),
						tac: String(find(cell || [], 'TAC') || '').trim(),
						cell_id: String(find(cell || [], 'Cell ID') || find(cell || [], 'cell_id') || '').trim()
					});
				}).catch(function() {});
			}.bind(this), 10);
		}

		if (self._neighborData) {
			buildNeighborTableInto(self._live.neighborBox, self._neighborData);
		} else if (!self._neighborStarted) {
			self._neighborStarted = true;
			window.setTimeout(function() {
				controls.getNeighborCell(self.section).then(function(nb) {
					self._neighborData = (nb && nb.neighborcell) || {};
					var live = self._live;
					if (live && live.root && live.root.isConnected && live.neighborBox)
						buildNeighborTableInto(live.neighborBox, self._neighborData);
				}).catch(function() {
					var live = self._live;
					if (live && live.root && live.root.isConnected && live.neighborBox)
						live.neighborBox.textContent = '邻区扫描失败，可刷新重试';
				});
			}.bind(this), 1200);
		}

		if (!self._collectStarted) {
			self._collectStarted = true;
			if (self.section) {
				self.collectData(self.section).then(function(full) {
					if (!full || !full.cell) return;
					var live = self._live;
					if (!live || !live.root || !live.root.isConnected) return;
					var fresh = self.render(full);
					if (live.root.parentNode)
						live.root.parentNode.replaceChild(fresh, live.root);
				});
			}
		}

		return layout;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});

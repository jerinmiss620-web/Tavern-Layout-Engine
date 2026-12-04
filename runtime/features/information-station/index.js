const STYLE_ID = 'tle-v3-information-station-style';

const STYLE = `
.tle-v3-sidebar-info {
  display: grid;
  flex: 0 1 auto;
  align-content: start;
  gap: 3px;
  width: 100%;
  min-width: 0;
  max-height: min(38dvh, 320px);
  margin: 4px 0 0;
  padding: 5px 2px 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-top: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));
  box-sizing: border-box;
}
.tle-v3-sidebar-info[hidden] { display: none !important; }
.tle-v3-info-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 22px;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: 4px 1px;
}
.tle-v3-info-copy {
  display: grid;
  grid-template-columns: minmax(0, .7fr) minmax(0, 1fr);
  align-items: baseline;
  gap: 5px;
  min-width: 0;
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  text-align: start;
  font: inherit;
}
.tle-v3-info-title {
  min-width: 0;
  overflow: hidden;
  font-size: .78em;
  line-height: 1.25;
  opacity: .58;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tle-v3-info-value {
  min-width: 0;
  overflow: hidden;
  font-size: .9em;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tle-v3-info-jump {
  display: grid;
  place-items: center;
  width: 22px;
  min-width: 22px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 5px;
  color: inherit;
  background: transparent;
  opacity: .55;
}
.tle-v3-info-jump:hover,
.tle-v3-info-jump:focus-visible {
  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));
  opacity: 1;
  outline: none;
}
`;

export function createInformationStationModule(context) {
  const host = context.services.get('host');
  const uiInfo = context.services.get('ui-info');
  const uiNavigation = context.services.get('ui-navigation');
  const surfaces = context.services.get('ui-surface');
  const doc = host.hostDocument;
  const holder = doc?.getElementById('top-settings-holder');
  if (!holder) throw new Error('信息站初始化失败：未找到原生 #top-settings-holder。');
  if (doc.getElementById(STYLE_ID)) throw new Error('检测到重复的 TLE v3 Information Station 样式。');

  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE;
  (doc.head || doc.documentElement).appendChild(style);

  const station = doc.createElement('section');
  station.className = 'tle-v3-sidebar-info';
  station.setAttribute('aria-label', '侧栏信息站');
  station.hidden = true;
  station.dataset.tleOwner = 'information-station';
  const rows = doc.createElement('div');
  rows.className = 'tle-v3-info-list';
  station.appendChild(rows);
  const customNavigation = holder.querySelector(':scope > .tle-v3-nav-items');
  if (customNavigation?.nextSibling) holder.insertBefore(station, customNavigation.nextSibling);
  else holder.appendChild(station);

  const unregisterSurface = surfaces.register('information-station', station);
  function render() {
    const visible = uiNavigation.getMode() === 'info';
    const snapshot = uiInfo.snapshot();
    station.hidden = !visible || snapshot.length === 0;
    if (station.hidden) return;

    const existing = new Map([...rows.children].map(node => [node.dataset.infoId, node]));
    for (const item of snapshot) {
      let row = existing.get(item.id);
      if (!row) {
        row = doc.createElement('div');
        row.className = 'tle-v3-info-row';
        row.dataset.infoId = item.id;
        const copy = doc.createElement('div');
        copy.className = 'tle-v3-info-copy';
        const title = doc.createElement('span');
        title.className = 'tle-v3-info-title';
        const value = doc.createElement('span');
        value.className = 'tle-v3-info-value';
        copy.append(title, value);
        row.appendChild(copy);
        if (item.routeId) {
          const jump = doc.createElement('button');
          jump.type = 'button';
          jump.className = 'tle-v3-info-jump fa-solid fa-chevron-right';
          jump.setAttribute('aria-label', '打开' + item.label);
          jump.addEventListener('click', () => {
            try { uiInfo.activate(item.id, { source: 'information-station' }); }
            catch (error) { context.reportError(error, { action: 'information.activate', item: item.id }); }
          });
          row.appendChild(jump);
        }
        rows.appendChild(row);
      }
      row.querySelector('.tle-v3-info-title').textContent = item.label;
      row.querySelector('.tle-v3-info-value').textContent = item.error ? '暂不可用' : (item.value || '—');
      existing.delete(item.id);
    }
    for (const stale of existing.values()) stale.remove();
  }

  const unsubscribeInfo = uiInfo.subscribe(render);
  const unsubscribeNavigation = uiNavigation.subscribe(render);
  render();

  return () => {
    unsubscribeNavigation();
    unsubscribeInfo();
    unregisterSurface();
    station.remove();
    style.remove();
  };
}

export const INFORMATION_STATION_PACKAGE = Object.freeze({
  id: 'information-station',
  apiVersion: 3,
  dependencies: Object.freeze([]),
  description: 'Independent information station rendering Core-registered status providers.',
});

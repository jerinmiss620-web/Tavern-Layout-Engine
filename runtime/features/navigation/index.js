import { createWorkspaceHeader } from './workspace-header.js';

const STYLE_ID = 'tle-v3-navigation-style';
const MODE_SET = new Set(['icons', 'labels', 'info']);

const STYLE = "\n/* Navigation geometry. Native drawers are never wrapped or reparented. */\nbody[data-tle-nav] {\n  --tle-rail-width: min(var(--tle-requested-width, 68px), calc(100vw - 16px));\n  --tle-rail-top: env(safe-area-inset-top, 0px);\n  --tle-rail-bottom: max(6px, env(safe-area-inset-bottom, 0px));\n  --tle-rail-header: 72px;\n  --tle-row-gap: 2px;\n  --tle-row-preferred: 44px;\n  --tle-engine-size: 36px;\n  --tle-row-height: min(var(--tle-row-preferred), calc((100dvh - var(--tle-rail-top) - var(--tle-rail-bottom) - var(--tle-rail-header) - var(--tle-engine-size) - 22px) / var(--tle-rows, 10) - var(--tle-row-gap)));\n  --tle-row-align: center;\n  --tle-nav-item-gap: 8px;\n  --tle-first-row-end: 0px;\n  --tle-hamburger-left: 8px;\n  --tle-native-left: var(--tle-rail-width);\n  --tle-native-top: 0px;\n  --tle-native-width: min(calc(var(--sheldWidth, 70vw) + 25vw), 75vw, calc(100vw - var(--tle-rail-width) - 12px));\n  --tle-preset-panel-width: min(calc(var(--sheldWidth, 737px) + 20vw), 82vw, calc(100vw - var(--tle-rail-width) - 12px));\n  --tle-panel-left: calc(var(--tle-rail-width) + 12px);\n  --tle-panel-top: max(12px, var(--tle-rail-top));\n  --tle-panel-bottom: max(12px, var(--tle-rail-bottom));\n}\nbody[data-tle-nav]:not([data-tle-nav=\"icons\"]) {\n  --tle-row-align: flex-start;\n  --tle-nav-item-gap: 8px;\n  --tle-nav-item-inset: 2px;\n}\n\nbody[data-tle-nav] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder) {\n  position: absolute !important;\n  inset: 0 auto auto 0 !important;\n  width: var(--tle-rail-width) !important;\n  min-width: 0 !important;\n  max-width: none !important;\n  height: 100dvh !important;\n  min-height: 0 !important;\n  max-height: none !important;\n  margin: 0 !important;\n  border-radius: 0 !important;\n  box-sizing: border-box !important;\n  overflow: visible !important;\n  transform: none !important;\n  translate: none !important;\n}\nbody[data-tle-nav] #top-bar#top-bar {\n  display: block !important;\n  z-index: 3005 !important;\n  pointer-events: none !important;\n}\nbody[data-tle-nav] #top-settings-holder#top-settings-holder {\n    z-index: 3005 !important;\n    display: flex !important;\n    flex-flow: column nowrap !important;\n    align-items: stretch !important;\n    justify-content: flex-start !important;\n    gap: var(--tle-row-gap) !important;\n    padding: calc(var(--tle-rail-top) + 2px) 12px var(--tle-rail-bottom) !important;\n}\n\n/* Core stages its native rail before applying theme compatibility. Do not\n   expose the relocated rail until the existing activation barrier opens. */\nbody[data-tle-nav]:has(> [data-tle-runtime-root=\"3\"][hidden]) :is(#top-bar#top-bar#top-bar, #top-settings-holder#top-settings-holder#top-settings-holder) {\n  display: none !important;\n  pointer-events: none !important;\n}\n\n/* Separate native navigation actions from the information group, without a divider. */\nbody[data-tle-nav=\"info\"] #top-settings-holder#top-settings-holder > .tle-sidebar-info {\n  margin-block-start: 12px;\n}\n\n/* Workspace header: identity on the left, search and drawer control on the right. */\n#tle-workspace-header {\n  display: flex;\n  flex: 0 0 var(--tle-rail-header);\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n  width: 100%;\n  min-width: 0;\n  height: var(--tle-rail-header);\n  margin: 0 0 2px;\n  padding: 2px 8px 5px;\n  box-sizing: border-box;\n  color: var(--SmartThemeBodyColor, inherit);\n}\n#tle-workspace-header .tle-workspace-brand {\n  display: flex;\n  flex: 1 1 auto;\n  flex-direction: column;\n  justify-content: center;\n  min-width: 0;\n  gap: 4px;\n}\n#tle-workspace-header .tle-workspace-greeting {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  width: fit-content;\n  max-width: 100%;\n  min-width: 0;\n  margin: 0;\n  padding: 0;\n  border: 0;\n  appearance: none;\n  -webkit-appearance: none;\n  color: var(--SmartThemeBodyColor, inherit);\n  background: transparent;\n  box-shadow: none;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n#tle-workspace-header .tle-workspace-greeting [data-tle-greeting-text] {\n  display: block;\n  min-width: 0;\n  overflow: hidden;\n  color: inherit;\n  font-size: clamp(17px, 1.2em, 21px);\n  font-weight: 650;\n  line-height: 1.12;\n  letter-spacing: -.025em;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n#tle-workspace-header .tle-workspace-greeting > i {\n  flex: 0 0 auto;\n  font-size: 10px;\n  line-height: 1;\n  opacity: .48;\n  transition: transform .16s ease, opacity .16s ease;\n}\n#tle-workspace-header .tle-workspace-greeting:hover,\n#tle-workspace-header .tle-workspace-greeting:focus-visible {\n  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));\n  outline: none;\n}\n#tle-workspace-header .tle-workspace-greeting:hover > i,\n#tle-workspace-header .tle-workspace-greeting:focus-visible > i {\n  opacity: .9;\n}\n#tle-workspace-header .tle-workspace-subtitle {\n  display: block;\n  min-width: 0;\n  overflow: hidden;\n  color: var(--SmartThemeBodyColor, inherit);\n  font-size: 9px;\n  font-weight: 650;\n  line-height: 1.2;\n  letter-spacing: .105em;\n  opacity: .55;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n#tle-workspace-header .tle-workspace-actions {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 4px;\n}\n#tle-workspace-header [hidden] { display: none !important; }\n#tle-workspace-header .tle-workspace-icon-button {\n  display: grid;\n  flex: 0 0 30px;\n  place-items: center;\n  width: 30px;\n  min-width: 30px;\n  height: 30px;\n  margin: 0;\n  padding: 0;\n  border: 0;\n  border-radius: 8px;\n  color: var(--SmartThemeBodyColor, inherit);\n  background: transparent;\n  box-shadow: none;\n  font-size: 15px;\n  line-height: 1;\n  opacity: .78;\n  cursor: pointer;\n  transition: color .16s ease, background .16s ease, opacity .16s ease;\n}\n#tle-workspace-header .tle-workspace-icon-button:hover,\n#tle-workspace-header .tle-workspace-icon-button:focus-visible {\n  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));\n  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 12%, transparent);\n  opacity: 1;\n}\n#tle-workspace-header #tle-mobile-hamburger {\n  position: static;\n  inset: auto;\n  z-index: auto;\n  flex: 0 0 30px;\n  width: 30px;\n  min-width: 30px;\n  height: 30px;\n  border-radius: 8px;\n  color: var(--SmartThemeBodyColor, inherit);\n  background: transparent;\n  font-size: 17px;\n}\n#tle-workspace-header #tle-mobile-hamburger:hover,\n#tle-workspace-header #tle-mobile-hamburger:focus-visible {\n  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));\n  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 12%, transparent);\n}\n#tle-workspace-header #tle-navigation-dock-toggle[aria-pressed=\"true\"] {\n  color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, inherit));\n  background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 13%, transparent);\n  opacity: 1;\n}\n#tle-workspace-header #tle-navigation-dock-toggle > i { transition: transform .16s ease; }\n#tle-workspace-header #tle-navigation-dock-toggle[aria-pressed=\"true\"] > i { transform: rotate(-35deg); }\nbody[data-tle-nav=\"icons\"] #tle-workspace-header {\n  --tle-rail-header: 50px;\n  justify-content: flex-end;\n  padding-inline: 0;\n}\nbody[data-tle-nav=\"icons\"] #tle-workspace-header .tle-workspace-brand { display: none !important; }\nbody[data-tle-nav=\"icons\"]:not([data-tle-overlay]) {\n  --tle-rail-header: 0px;\n}\nbody[data-tle-nav=\"icons\"]:not([data-tle-overlay]) #tle-workspace-header { display: none !important; }\nbody[data-tle-nav=\"icons\"][data-tle-docked]:not([data-tle-overlay]) { --tle-rail-header: 50px; }\nbody[data-tle-nav=\"icons\"][data-tle-docked]:not([data-tle-overlay]) #tle-workspace-header { display: flex !important; }\nbody[data-tle-nav] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder)::before,\nbody[data-tle-nav] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder)::after { content: none !important; }\nbody[data-tle-overlay=\"closed\"] :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder) {\n  visibility: hidden !important;\n  pointer-events: none !important;\n}\nbody[data-tle-overlay=\"closed\"] #top-settings-holder#top-settings-holder > .drawer:not(:has(> .openDrawer)),\nbody[data-tle-overlay=\"closed\"] #top-settings-holder > :is(.tle-sidebar-info, #tle-nav-entry) {\n  display: none !important;\n}\nbody[data-tle-overlay=\"closed\"] #top-settings-holder > .drawer:has(> .openDrawer) {\n  visibility: hidden !important;\n  pointer-events: none !important;\n}\nbody[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer {\n  position: static !important;\n  display: flex !important;\n  flex: 0 0 max(1px, var(--tle-row-height)) !important;\n  flex-flow: row nowrap !important;\n  align-items: center !important;\n  justify-content: var(--tle-row-align) !important;\n  gap: var(--tle-nav-item-gap) !important;\n  width: 100% !important;\n  min-width: 0 !important;\n  height: auto !important;\n  min-height: 0 !important;\n  margin: 0 !important;\n  overflow: visible !important;\n  box-sizing: border-box !important;\n}\nbody[data-tle-nav]:not([data-tle-nav=\"icons\"]) #top-settings-holder#top-settings-holder > .drawer {\n  padding-inline-start: var(--tle-nav-item-inset) !important;\n}\nbody[data-tle-nav] #top-settings-holder > .drawer:first-child { padding-right: var(--tle-first-row-end); }\n#top-settings-holder > .drawer > .tle-drawer-label {\n  display: none;\n  flex: 1 1 auto;\n  min-width: 0;\n  overflow: hidden;\n  color: inherit;\n  font: inherit;\n  font-size: clamp(13px, 1em, 16px);\n  line-height: 1.35;\n  text-align: start;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  cursor: pointer;\n}\nbody[data-tle-nav]:not([data-tle-nav=\"icons\"]) #top-settings-holder > .drawer > .tle-drawer-label {\n  display: block;\n}\n/* Highlight the native Tavern navigation label while its own drawer is selected. */\nbody[data-tle-nav] #top-settings-holder > .drawer:has(> .drawer-content.openDrawer) > .tle-drawer-label {\n  color: var(--SmartThemeQuoteColor, inherit);\n  font-weight: 650;\n}\nbody[data-tle-nav] #top-settings-holder > .drawer:has(> .drawer-content.openDrawer) > .drawer-toggle {\n  color: var(--SmartThemeQuoteColor, inherit);\n}\nbody[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer > .drawer-content.openDrawer {\n  position: absolute !important;\n  inset: var(--tle-native-top) auto auto var(--tle-native-left) !important;\n  width: var(--tle-drawer-width, var(--tle-native-width)) !important;\n  min-width: 0 !important;\n  max-width: none !important;\n  height: calc(100dvh - var(--tle-native-top)) !important;\n  min-height: 0 !important;\n  max-height: none !important;\n  margin: 0 !important;\n  box-sizing: border-box !important;\n  overflow: auto !important;\n  visibility: visible !important;\n  pointer-events: auto !important;\n}\n/* TLE repositions native drawers into the side rail. Disable the host's vertical reveal and height/display transition before that repositioning occurs. */\nbody[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer > .drawer-content {\n  animation: none !important;\n  transition: none !important;\n  transition-behavior: normal !important;\n}\n\n#tle-nav-entry {\n  display: flex;\n  flex: 0 0 var(--tle-engine-size);\n  align-self: stretch;\n  width: 100%;\n  min-width: 0;\n  height: var(--tle-engine-size);\n  margin: auto 0 0;\n  padding: 0 8px 6px;\n  box-sizing: border-box;\n}\n#tle-nav-entry > button {\n  position: relative;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  gap: 9px;\n  width: 100%;\n  min-width: 0;\n  height: 100%;\n  padding: 3px;\n  border: 1px solid var(--SmartThemeBorderColor, currentColor);\n  border-color: color-mix(in srgb, var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, currentColor)) 24%, transparent);\n  border-radius: 12px;\n  color: var(--SmartThemeBodyColor, inherit);\n  background: color-mix(in srgb, var(--SmartThemeBlurTintColor, var(--SmartThemeBodyColor, #777)) 18%, transparent);\n  cursor: pointer;\n  transition: background .18s ease, border-color .18s ease, box-shadow .18s ease, transform .18s ease, color .18s ease;\n}\n#tle-nav-entry > button:hover, #tle-nav-entry > button:focus-visible {\n  border-color: var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, currentColor));\n  background: color-mix(in srgb, var(--SmartThemeQuoteColor, var(--SmartThemeBodyColor, #888)) 12%, var(--SmartThemeBlurTintColor, transparent));\n  box-shadow: 0 0 12px color-mix(in srgb, var(--SmartThemeQuoteColor, #888) 18%, transparent);\n}\n#tle-nav-entry > button[aria-expanded=\"true\"] {\n  color: var(--SmartThemeQuoteColor, inherit);\n  border-color: var(--SmartThemeQuoteColor, currentColor);\n  background: color-mix(in srgb, var(--SmartThemeQuoteColor, #888) 13%, var(--SmartThemeBlurTintColor, transparent));\n  box-shadow: 0 0 12px color-mix(in srgb, var(--SmartThemeQuoteColor, #888) 16%, transparent);\n}\n#tle-nav-entry > button[aria-expanded=\"true\"] .tle-engine-copy strong,\n#tle-nav-entry > button[aria-expanded=\"true\"] .tle-engine-copy small {\n  color: var(--SmartThemeQuoteColor, inherit);\n  opacity: 1;\n}\n#tle-nav-entry > button:active { transform: translateY(1px); }\n#tle-nav-entry .tle-engine-mark { display: grid; place-items: center; flex: 0 0 30px; width: 30px; height: 30px; }\n#tle-nav-entry .tle-engine-mark svg { display: block; width: 100%; height: 100%; overflow: visible; }\n#tle-nav-entry .tle-engine-copy { display: flex; flex: 1 1 auto; min-width: 0; flex-direction: column; align-items: flex-start; gap: 1px; text-align: left; line-height: 1.1; }\n#tle-nav-entry .tle-engine-copy strong { font-size: 11px; font-weight: 750; letter-spacing: .12em; }\n#tle-nav-entry .tle-engine-copy small { font-size: 9px; opacity: .62; letter-spacing: .035em; }\nbody[data-tle-nav=\"icons\"] #tle-nav-entry {\n  align-self: center;\n  justify-self: center;\n  width: var(--tle-engine-size);\n  margin-inline: auto;\n  padding: 0;\n}\nbody[data-tle-nav=\"icons\"] #tle-nav-entry > button {\n  justify-content: center;\n  margin-inline: auto;\n  padding: 2px;\n  border-radius: 11px;\n}\nbody[data-tle-nav=\"icons\"] #tle-nav-entry .tle-engine-mark { width: 30px; height: 30px; flex-basis: 30px; }\nbody[data-tle-nav=\"icons\"] #tle-nav-entry .tle-engine-copy { display: none !important; }\nbody[data-tle-nav=\"labels\"] #tle-nav-entry, body[data-tle-nav=\"info\"] #tle-nav-entry { --tle-engine-size: 48px; }\n#tle-mobile-hamburger {\n  position: absolute;\n  inset: calc(var(--tle-rail-top) + 4px) auto auto var(--tle-hamburger-left);\n  z-index: 3006;\n  display: none;\n  place-items: center;\n  width: 36px;\n  height: 36px;\n  padding: 0;\n  border: 0;\n  border-radius: 50%;\n  box-sizing: border-box;\n  color: var(--SmartThemeBodyColor, inherit);\n  background-color: var(--SmartThemeBlurTintColor, #282027);\n  background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1);\n  box-shadow: 0 0 2px rgba(0 0 0 / 22%);\n  font-size: 14px;\n  line-height: 1;\n  cursor: pointer;\n}\nbody[data-tle-nav] #tle-mobile-hamburger:not([hidden]) { display: grid; }\n/* A generic external fullscreen surface may suppress navigation toggles,\n   but must never suppress the diagnostic escape hatch. */\nbody[data-tle-external-surface] #tle-mobile-hamburger {\n  display: none !important;\n  pointer-events: none !important;\n}\n\n/* Compact icon-only mode: reserve a dedicated hamburger row and center both controls. */\nbody[data-tle-nav=\"icons\"] {\n  --tle-rail-header: 50px;\n  --tle-hamburger-left: calc((var(--tle-rail-width) - 36px) / 2);\n}\nbody[data-tle-nav=\"icons\"] #tle-mobile-hamburger {\n  inset-inline-start: calc((var(--tle-rail-width) - 36px) / 2);\n}\n@media (max-width: 480px) {\n  body[data-tle-nav]:not([data-tle-nav=\"icons\"]) {\n    --tle-rail-width: min(80dvw, calc(100vw - 44px));\n  }\n}\n\n@media (max-height: 530px) {\n  body[data-tle-nav][data-tle-compact] {\n    --tle-row-height: min(var(--tle-row-preferred), calc((100dvh - var(--tle-rail-top) - var(--tle-rail-bottom) - var(--tle-rail-header) - var(--tle-engine-size) - 28px) / var(--tle-half-rows, 5) - var(--tle-row-gap)));\n  }\n  body[data-tle-nav=\"icons\"][data-tle-compact] { --tle-rail-width: 96px; }\n  body[data-tle-nav][data-tle-compact] #tle-workspace-header {\n    position: absolute;\n    inset: var(--tle-rail-top) 6px auto;\n    width: auto;\n    margin: 0;\n  }\n  body[data-tle-nav][data-tle-compact] #top-settings-holder#top-settings-holder {\n    padding-top: calc(var(--tle-rail-top) + var(--tle-rail-header) + 2px) !important;\n    display: grid !important;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    grid-template-rows: repeat(var(--tle-half-rows, 5), max(1px, var(--tle-row-height))) minmax(0, 1fr) auto;\n    align-content: start;\n    column-gap: 4px !important;\n  }\n  body[data-tle-compact] #top-settings-holder > .drawer:first-child { padding-right: 0; }\n  body[data-tle-compact] #top-settings-holder > .tle-sidebar-info { grid-area: -3 / 1 / -2 / -1; align-self: start; max-height: 100%; }\n  body[data-tle-compact] #tle-nav-entry { grid-area: -2 / 1 / -1 / -1; }\n}\n\n\n\nbody.tle-global-search-open { overflow: hidden !important; }\n#tle-global-search-panel {\n  position: fixed;\n  inset: 0;\n  z-index: 10090;\n  display: grid;\n  place-items: center;\n  padding: 16px;\n  box-sizing: border-box;\n  color: var(--SmartThemeBodyColor, inherit);\n  background: rgb(from var(--SmartThemeBlurTintColor) r g b / .5);\n}\n#tle-global-search-panel[hidden] { display: none !important; }\n#tle-global-search-panel .tle-search-surface {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  width: min(560px, calc(100vw - 32px));\n  height: min(700px, 70dvh);\n  max-height: calc(100dvh - 32px);\n  min-height: 280px;\n  min-width: 0;\n  margin: 0;\n  padding: 16px;\n  box-sizing: border-box;\n  overflow: hidden;\n  text-align: left;\n  color: var(--SmartThemeBodyColor, inherit);\n}\n#tle-global-search-panel .tle-search-heading,\n#tle-organizer-panel.drawer-content > .tle-search-heading {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  min-width: 0;\n  padding-bottom: 10px;\n  border-bottom: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%));\n}\n#tle-global-search-panel .tle-search-heading-copy {\n  display: flex;\n  flex: 1 1 auto;\n  flex-direction: column;\n  min-width: 0;\n  gap: 3px;\n}\n#tle-global-search-panel .tle-search-title,\n#tle-organizer-panel.drawer-content > .tle-search-heading .tle-search-title { font-size: 1.08em; font-weight: 700; }\n#tle-global-search-panel .tle-search-subtitle { font-size: .78em; opacity: .62; }\n#tle-global-search-panel .tle-search-close {\n  display: grid;\n  flex: 0 0 34px;\n  place-items: center;\n  width: 34px;\n  height: 34px;\n  padding: 0;\n  border: 0;\n  border-radius: 9px;\n  color: inherit;\n  background: rgb(127 127 127 / 12%);\n  font-size: 21px;\n  line-height: 1;\n  cursor: pointer;\n}\n#tle-global-search-panel .tle-search-close:hover { background: rgb(127 127 127 / 22%); }\n.tle-search-field-wrap {\n  display: flex;\n  flex: 0 0 auto;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n.tle-search-field-wrap > .fa-magnifying-glass {\n  flex: 0 0 auto;\n  opacity: .68;\n  font-size: 14px;\n}\n.tle-search-field-wrap input.tle-search-field { flex: 1 1 auto; }\n#tle-global-search-panel button { color: inherit; border: 0; cursor: pointer; font: inherit; }\n#tle-global-search-panel [hidden],\n#tle-organizer-panel.drawer-content [hidden] { display: none !important; }\n#tle-global-search-panel .tle-search-results {\n  display: block;\n  flex: 1 1 auto;\n  min-height: 0;\n  overflow: auto;\n  overscroll-behavior: contain;\n  padding: 4px 2px 10px;\n}\n#tle-global-search-panel .tle-search-status {\n  padding: 10px 4px;\n  font-size: 12px;\n  opacity: .7;\n}\n#tle-global-search-panel .tle-search-result {\n  display: flex;\n  flex-direction: column;\n  gap: 5px;\n  width: 100%;\n  min-height: 52px;\n  padding: 10px;\n  margin: 0 0 5px;\n  border-radius: 10px;\n  background: rgb(127 127 127 / 10%);\n  text-align: start;\n  overflow-wrap: anywhere;\n}\n#tle-global-search-panel .tle-search-result small { font-size: 11px; opacity: .65; }\n#tle-global-search-panel .tle-search-result:hover,\n#tle-global-search-panel .tle-search-result:focus-visible {\n  background: rgb(127 127 127 / 25%);\n  outline: 2px solid var(--SmartThemeQuoteColor, #8bbcff);\n  outline-offset: -2px;\n}\n#tle-global-search-panel .tle-search-more {\n  width: 100%;\n  padding: 12px 4px;\n  background: transparent;\n}\n#tle-global-search-panel .tle-search-organizer-jump {\n  display: inline-flex;\n  flex: 0 0 auto;\n  align-items: center;\n  justify-content: center;\n  gap: 6px;\n  min-height: 34px;\n  padding: 6px 10px !important;\n  border: 1px solid var(--SmartThemeBorderColor, rgb(127 127 127 / 22%)) !important;\n  border-radius: 9px;\n  background: rgb(127 127 127 / 9%);\n  font-size: .84em !important;\n  white-space: nowrap;\n}\n#tle-global-search-panel .tle-search-organizer-jump:hover {\n  border-color: var(--SmartThemeQuoteColor, currentColor) !important;\n  background: rgb(127 127 127 / 15%);\n}\n#tle-global-search-panel .tle-organizer-search-view,\n#tle-organizer-panel.drawer-content > .tle-organizer-resources {\n  display: flex;\n  flex: 1 1 auto;\n  flex-direction: column;\n  min-width: 0;\n  min-height: 0;\n  overflow: hidden;\n}\n@media (max-width: 700px) {\n#tle-global-search-panel .tle-search-surface { padding: 12px; gap: 10px; }\n#tle-global-search-panel .tle-search-heading { flex-wrap: wrap; row-gap: 8px; }\n#tle-global-search-panel .tle-search-heading-copy {\n    order: 1;\n    flex: 1 1 calc(100% - 48px);\n  }\n#tle-global-search-panel .tle-search-close {\n    order: 3;\n    margin-inline-start: auto;\n  }\n#tle-global-search-panel .tle-search-organizer-jump {\n    order: 2;\n    margin-inline-start: auto;\n  }\n}\n.tle-search-highlight {\n  outline: 3px solid var(--SmartThemeQuoteColor, #78b7ff) !important;\n  outline-offset: -2px !important;\n  box-shadow: 0 0 0 5px rgb(120 183 255 / 22%) !important;\n  scroll-margin-block: 64px;\n}\n.tle-search-location {\n  padding: 8px 10px;\n  margin: 6px 0;\n  border-radius: 8px;\n  background: rgb(120 183 255 / 18%);\n  overflow-wrap: anywhere;\n}\n#tle-v3-persona-picker .tle-v3-persona-result {\n  display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; text-align: start;\n}\n#tle-v3-persona-picker .tle-v3-persona-avatar {\n  display: inline-flex; flex: 0 0 32px; align-items: center; justify-content: center;\n  width: 32px; height: 32px; overflow: hidden; border-radius: 7px; background: rgb(127 127 127 / 13%);\n}\n#tle-v3-persona-picker .tle-v3-persona-avatar img {\n  display: block; width: 100%; height: 100%; object-fit: cover; object-position: center;\n}\n#tle-v3-persona-picker .tle-v3-persona-avatar.is-fallback::before { content: '♙'; font-size: 17px; opacity: .5; }\n#tle-v3-persona-picker .tle-v3-persona-copy { display: grid; flex: 1 1 auto; gap: 2px; min-width: 0; }\n#tle-v3-persona-picker .tle-v3-persona-copy strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n#tle-v3-persona-picker .tle-v3-persona-copy small { overflow-wrap: anywhere; opacity: .68; }\n#tle-v3-persona-picker .tle-v3-persona-tags { display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }\n#tle-v3-persona-picker .tle-v3-persona-tag,\n#tle-v3-persona-picker .tle-v3-persona-tag-chip {\n  display: inline-flex; flex: 0 0 auto; align-items: center; max-width: 100%; padding: 2px 7px;\n  border: 1px solid color-mix(in srgb, var(--SmartThemeBorderColor, currentColor) 55%, transparent);\n  border-radius: 999px; background: color-mix(in srgb, var(--SmartThemeQuoteColor, currentColor) 8%, transparent);\n  font-size: .72em; line-height: 1.35; overflow-wrap: anywhere;\n}\n#tle-v3-persona-picker .tle-v3-persona-tag { white-space: nowrap; }\n\n\n#tle-v3-persona-picker button { white-space: nowrap !important; }\n\n/* TLE-owned panels keep button labels on one line. This does not constrain parent flex wrapping. */\n[id^=\"tle-\"] .menu_button,\n.tle-sidebar-info .menu_button,\n.tle-v3-command-dialog .menu_button { white-space: nowrap; }\n";
const HOST_SHELL_STYLE = "/* Mobile prompt editor: keep the panel flush to the viewport and place safe-area\n   spacing inside the editor rather than adding an external bottom gap. */\n@media (max-width: 1000px) {\n  body[data-tle-nav] #completion_prompt_manager_popup.drawer-content.openDrawer {\n    top: 0 !important;\n    bottom: 0 !important;\n    height: auto !important;\n    box-sizing: border-box !important;\n    padding-block-start: var(--topBarBlockSize) !important;\n    padding-block-end: 0 !important;\n  }\n}\n\n#sheld#sheld#sheld {\n  position: absolute !important;\n  inset: 0 !important;\n  display: flex !important;\n  flex-direction: column !important;\n  height: 100dvh !important;\n  min-height: 0 !important;\n  max-height: none !important;\n  overflow: hidden !important;\n}\n/* The shell is a definite-height column; the chat fills its remaining space.\n   A zero flex basis prevents each native chat insertion from using its entire\n   message tree as the intrinsic flex basis (particularly with cqw/cqi).\n   Do not modify the theme's container-type, inline size or message styles. */\n#sheld#sheld#sheld #chat {\n  flex: 1 1 0px !important;\n  height: auto !important;\n  min-height: 0 !important;\n  max-height: none !important;\n  overflow-y: auto;\n}\n\n/*\n * ChatSurface-safe floor-0 clearance.\n * The extra space is real #chat padding, not an unmanaged child node.\n * TT's virtualizer already reads paddingBlockStart as part of its geometry.\n */\nbody[data-tle-nav] #chat:not([data-tle-floor-zero-measuring]) {\n  padding-block-start: calc(\n    var(--tle-floor-zero-padding-base, 0px) +\n    max(0px, env(safe-area-inset-top, 0px) + 48px\n      - var(--tle-floor-zero-message-margin, 0px)\n      - var(--tle-floor-zero-row-gap, 0px))\n  ) !important;\n}\n\n/* TLE_CHAT_FADE_STYLES_START */\n/* Fade Engine CSS is owned by the active chat.fade instance. */\n/* TLE_CHAT_FADE_STYLES_END */\n\n#sheld#sheld#sheld #form_sheld {\n  flex: 0 0 auto !important;\n  position: relative !important;\n  z-index: 31 !important;\n}\n\n/* Scroll Bottom CSS is owned by the active chat.scroll-bottom instance. */\n@media (width > 1000px) {\n  #sheld#sheld#sheld {\n    width: min(var(--sheldWidth, 100%), 100%) !important;\n    max-width: 100% !important;\n    margin: 0 auto !important;\n    box-sizing: border-box;\n  }\n  #sheld#sheld#sheld :is(#chat, #form_sheld) {\n    align-self: center !important;\n    width: 100% !important;\n    max-width: 100% !important;\n    margin-inline: auto !important;\n  }\n}\n@media screen and (min-width: 1000px) {\n  .zoomed_avatar.draggable { z-index: 31 !important; }\n}\n@media screen and (min-width: 1000px) {\n  .zoomed_avatar {\n    top: 50dvh;\n    --leftPosition: 50dvw !important;\n    translate: -50% -50% !important;\n    width: max(400px,30dvw);\n    height: max(600px,45dvw);\n  }\n}\n@media (max-width: 1000px) {\n  body[data-tle-nav] {\n    --tle-rail-width: min(var(--tle-requested-width, 68px), calc(100vw - 44px));\n    --tle-row-gap: 1px;\n    --tle-row-preferred: 36px;\n    --tle-panel-left: 12px;\n    --tle-panel-bottom: calc(var(--tle-rail-bottom) + var(--tle-engine-size) + 6px);\n    --tle-native-left: 0px;\n    --tle-native-top: 0px;\n    --tle-native-width: 100vw;\n  }\n  /* A native mobile Drawer is the active viewport, not another rail row.\n     Hide the underlying rail without hiding or reparenting its open drawer. */\n  body[data-tle-nav]:has(#top-settings-holder > .drawer > .drawer-content.openDrawer) #top-bar#top-bar,\n  body[data-tle-nav] #top-settings-holder#top-settings-holder:has(> .drawer > .drawer-content.openDrawer),\n  body[data-tle-nav]:has(#tle-control-panel.drawer-content.openDrawer:not([hidden])) :is(#top-bar#top-bar, #top-settings-holder#top-settings-holder) {\n    visibility: hidden !important;\n    pointer-events: none !important;\n  }\n  body[data-tle-nav] #top-settings-holder#top-settings-holder:has(> .drawer > .drawer-content.openDrawer) > :not(.drawer:has(> .drawer-content.openDrawer)),\n  body[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer:has(> .drawer-content.openDrawer) > :is(.drawer-toggle, .tle-drawer-label) {\n    display: none !important;\n    pointer-events: none !important;\n  }\n  /* All top-level mobile Drawers use the same viewport geometry, including\n     the body-mounted Engine Hub. Organizer already lives in a native Drawer. */\n  body[data-tle-nav] #top-settings-holder#top-settings-holder > .drawer > .drawer-content.openDrawer,\n  body[data-tle-nav] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer {\n    inset: 0 auto auto 0 !important;\n    width: 100vw !important;\n    height: 100dvh !important;\n    padding-block-start: calc(var(--tle-rail-top) + 44px) !important;\n    visibility: visible !important;\n    pointer-events: auto !important;\n  }\n  body[data-tle-nav]:has(#top-settings-holder > .drawer > .drawer-content.openDrawer:not([hidden]), #tle-control-panel.drawer-content.openDrawer:not([hidden])) #tle-mobile-hamburger {\n    display: none !important;\n  }\n  body[data-tle-nav]:not([data-tle-external-surface]):not(:has(dialog[open])):has(#top-settings-holder > .drawer > .drawer-content.openDrawer:not([hidden]):not([data-tle-quick-panel]), #tle-control-panel.drawer-content.openDrawer:not([hidden])) #tle-drawer-back {\n    display: inline-flex !important;\n  }\n  #sheld#sheld#sheld { padding-bottom: env(safe-area-inset-bottom, 0px); box-sizing: border-box; }\n}\n#tle-drawer-back {\n  display: none !important;\n  position: fixed;\n  inset: calc(env(safe-area-inset-top, 0px) + 4px) auto auto max(8px, env(safe-area-inset-left, 0px));\n  z-index: 10040;\n  width: 36px;\n  height: 36px;\n  min-width: 36px;\n  margin: 0;\n  padding: 0;\n  border: 0;\n  border-radius: 50%;\n  align-items: center;\n  justify-content: center;\n  box-sizing: border-box;\n  color: var(--SmartThemeBodyColor, inherit);\n  background-color: var(--SmartThemeBlurTintColor, #282027);\n  background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1);\n  box-shadow: 0 0 2px rgba(0 0 0 / 22%);\n  font-size: 14px;\n  line-height: 1;\n  cursor: pointer;\n}\n";

const DRAWER_LABELS_BY_PANEL = Object.freeze({
  'left-nav-panel': 'AI响应配置',
  'sys-settings-panel': 'API连接配置',
  rm_api_block: 'API连接配置',
  API: 'API连接配置',
  AdvancedFormatting: '高级格式化设置',
  WorldInfo: '世界书',
  'user-settings-block': '用户设置',
  Backgrounds: '背景',
  'bg-menu': '背景',
  rm_extensions_block: '扩展程序',
  extensions_settings: '扩展程序',
  PersonaManagement: '用户设定管理',
  'right-nav-panel': '角色管理',
});
const DRAWER_LABELS_BY_ID = Object.freeze({
  'ai-config-button': 'AI响应配置',
  leftNavDrawer: 'AI响应配置',
  'sys-settings-button': 'API连接配置',
  'api-config-button': 'API连接配置',
  'advanced-formatting-button': '高级格式化设置',
  'WI-SP-button': '世界书',
  'world-info-button': '世界书',
  'user-settings-button': '用户设置',
  'backgrounds-button': '背景',
  'extensions-settings-button': '扩展程序',
  'persona-management-button': '用户设定管理',
  'persona-drawer': '用户设定管理',
  rightNavHolder: '角色管理',
  'character-management-button': '角色管理',
});
const DRAWER_LABEL_ALIASES = new Map([
  ['ai response configuration', 'AI响应配置'],
  ['ai 响应配置', 'AI响应配置'],
  ['预设管理', 'AI响应配置'],
  ['api connections', 'API连接配置'],
  ['api connection configuration', 'API连接配置'],
  ['api configuration', 'API连接配置'],
  ['api 配置', 'API连接配置'],
  ['api 连接配置', 'API连接配置'],
  ['advanced formatting', '高级格式化设置'],
  ['高级格式化', '高级格式化设置'],
  ['world info', '世界书'],
  ['world lore', '世界书'],
  ['world book', '世界书'],
  ['世界/知识书', '世界书'],
  ['世界书管理', '世界书'],
  ['user settings', '用户设置'],
  ['background', '背景'],
  ['backgrounds', '背景'],
  ['change background image', '背景'],
  ['背景设置', '背景'],
  ['extension', '扩展程序'],
  ['extensions', '扩展程序'],
  ['扩展', '扩展程序'],
  ['persona management', '用户设定管理'],
  ['user persona', '用户设定管理'],
  ['user identity management', '用户设定管理'],
  ['user 身份管理', '用户设定管理'],
  ['character management', '角色管理'],
]);
function normalizeDrawerLabel(value) {
  const label = String(value || '').replace(/\s+/g, ' ').trim();
  if (!label) return '';
  return DRAWER_LABEL_ALIASES.get(label.toLowerCase()) || label;
}
function drawerLabel(drawer, index) {
  const panels = [...drawer.querySelectorAll('.drawer-content[id]')];
  const knownPanel = panels.map(panel => DRAWER_LABELS_BY_PANEL[panel.id]).find(Boolean);
  const knownDrawer = DRAWER_LABELS_BY_ID[drawer.id];
  if (knownPanel || knownDrawer) return knownPanel || knownDrawer;
  const toggle = drawer.querySelector(':scope > .drawer-toggle');
  const title = [toggle, toggle?.querySelector('.drawer-icon'), drawer, ...panels]
    .flatMap(node => [
      node?.getAttribute('aria-label'),
      node?.getAttribute('title'),
      node?.getAttribute('data-i18n')?.replace(/^\[title\]/, ''),
    ])
    .find(value => value?.trim());
  return normalizeDrawerLabel(title) || '导航 ' + (index + 1);
}

const COMPATIBILITY_STYLE = "/* Stable Core compatibility layer: keep these opt-in layout repairs with the navigation surface. */\nbody[data-tle-compat-layer-repair] #top-settings-holder#top-settings-holder#top-settings-holder { z-index: 3005 !important; }\nbody[data-tle-compat-layer-repair] #top-bar#top-bar#top-bar { z-index: 3005 !important; }\nbody[data-tle-compat-layer-repair] #left-nav-panel#left-nav-panel#left-nav-panel { z-index: 3000 !important; }\nbody[data-tle-compat-layer-repair] .fillRight.fillRight.fillRight { z-index: 3000 !important; }\nbody[data-tle-compat-layer-repair] .popup { z-index: auto !important; }\nbody[data-tle-compat-layer-repair] .drawer-content.openDrawer:not(#tle-control-panel):not(#completion_prompt_manager_popup) { z-index: auto !important; }\nbody[data-tle-compat-layer-repair] #completion_prompt_manager_popup#completion_prompt_manager_popup#completion_prompt_manager_popup { z-index: 3010 !important; }\nbody[data-tle-compat-layer-repair] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content,\nbody[data-tle-compat-layer-repair] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content.openDrawer { z-index: 3006 !important; }\n\nbody[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle {\n  display: flex !important; position: relative !important;\n  flex: 0 0 min(44px, var(--tle-row-height)) !important;\n  width: min(44px, var(--tle-row-height)) !important;\n  min-width: min(44px, var(--tle-row-height)) !important;\n  max-width: min(44px, var(--tle-row-height)) !important;\n  height: min(44px, var(--tle-row-height)) !important;\n  min-height: min(44px, var(--tle-row-height)) !important;\n  max-height: min(44px, var(--tle-row-height)) !important;\n  align-self: center !important; align-items: center !important;\n  justify-content: center !important; padding: 0 !important;\n  margin: 0 !important; box-sizing: border-box !important;\n  pointer-events: auto !important;\n}\nbody[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon {\n  display: flex !important; position: relative !important;\n  flex: 0 0 100% !important; width: 100% !important; min-width: 100% !important;\n  max-width: 100% !important; height: 100% !important; min-height: 100% !important;\n  max-height: 100% !important; align-items: center !important;\n  justify-content: center !important; padding: 0 !important; margin: 0 !important;\n  box-sizing: border-box !important; pointer-events: auto !important;\n  visibility: visible !important; opacity: var(--tle-nav-icon-opacity, 0.7) !important;\n}\nbody[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon > *,\nbody[data-tle-nav][data-tle-compat-nav-repair] #top-settings-holder#top-settings-holder > .drawer > .drawer-toggle .drawer-icon::before {\n  display: inline-block !important; visibility: visible !important; opacity: 1 !important;\n}\nbody[data-tle-nav][data-tle-compat-nav-repair]:not([data-tle-nav=\"icons\"]) #top-settings-holder#top-settings-holder > .drawer > .tle-drawer-label {\n  display: block !important; flex: 1 1 auto !important; min-width: 0 !important;\n  margin: 0 !important; align-self: center !important; text-align: left !important;\n}\n\nbody[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > .drawer > .tle-drawer-label,\nbody[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > #tle-workspace-header :is(.tle-workspace-greeting, [data-tle-greeting-text], .tle-workspace-subtitle, .tle-workspace-icon-button, #tle-mobile-hamburger),\nbody[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > .tle-sidebar-info :is(.tle-info-title, .tle-info-value, .tle-info-copy, .tle-info-arrow, .tle-info-empty),\nbody[data-tle-nav][data-tle-compat-nav-text] #top-settings-holder#top-settings-holder > #tle-nav-entry .tle-engine-copy :is(strong, small) {\n  color: var(--tle-nav-text-color) !important;\n}\n\nbody[data-tle-compat-structure-repair=\"true\"] #sheld#sheld#sheld #chat#chat {\n  position: relative !important; inset: auto !important; flex: 1 1 0px !important;\n  height: auto !important; min-height: 0 !important; max-height: none !important;\n  overflow-y: auto !important;\n}\nbody[data-tle-compat-structure-repair=\"true\"] #sheld#sheld#sheld #form_sheld#form_sheld {\n  position: relative !important; inset: auto !important; flex: 0 0 auto !important;\n}\n\nbody[data-tle-compat-panel-bg] #top-settings-holder#top-settings-holder#top-settings-holder,\nbody[data-tle-compat-panel-bg] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content {\n  background-color: rgb(from var(--SmartThemeBlurTintColor, #282027) r g b / 1) !important;\n}\nbody[data-tle-compat-panel-bg][data-tle-compat-panel-bg-mode=\"custom\"] #top-settings-holder#top-settings-holder#top-settings-holder,\nbody[data-tle-compat-panel-bg][data-tle-compat-panel-bg-mode=\"custom\"] #tle-control-panel#tle-control-panel#tle-control-panel.drawer-content {\n  background-color: var(--tle-compat-panel-bg-custom, #282027) !important;\n}";

export function createNavigationModule(context) {
  const host = context.services.get('host');
  const uiNavigation = context.services.get('ui-navigation');
  const surfaces = context.services.get('ui-surface');
  const resourceCatalog = context.services.get('resource-catalog');
  const quickUI = context.services.get('quick-ui');
  const doc = host.hostDocument;
  const win = host.hostWindow;
  const body = doc?.body;
  const topBar = doc?.getElementById('top-bar');
  const holder = doc?.getElementById('top-settings-holder');
  if (!body || !topBar || !holder) {
    throw new Error('导航初始化失败：未找到酒馆原生 #top-bar / #top-settings-holder。');
  }
  if (doc.getElementById(STYLE_ID)) throw new Error('检测到重复的 TLE v3 Navigation 样式。');

  const previousMode = body.getAttribute('data-tle-v3-nav');
  const previousLegacyMode = body.getAttribute('data-tle-nav');
  const previousWidth = body.style.getPropertyValue('--tle-v3-rail-width');
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = STYLE + HOST_SHELL_STYLE + COMPATIBILITY_STYLE;
  (doc.head || doc.documentElement).appendChild(style);

  const workspaceHeader = createWorkspaceHeader({
    context, host, uiNavigation, resourceCatalog, quickUI, holder, body, drawerLabel,
  });

  // One viewport-level return control, not an extra node inside every native
  // form or Organizer flex layout. Visibility follows the open Drawer in CSS.
  const drawerBack = doc.createElement('button');
  drawerBack.id = 'tle-drawer-back';
  drawerBack.type = 'button';
  drawerBack.title = '返回侧边导航';
  drawerBack.setAttribute('aria-label', '返回侧边导航');
  drawerBack.innerHTML = '<i class="fa-solid fa-chevron-left" aria-hidden="true"></i>';
  body.appendChild(drawerBack);
  function returnToNavigation() {
    const mobile = Number(win.innerWidth || 0) <= 1000;
    if (!mobile || context.signal.aborted || body.hasAttribute('data-tle-external-surface')
      || doc.querySelector('dialog[open]')) return false;
    const engine = doc.querySelector('#tle-control-panel.drawer-content.openDrawer:not([hidden])');
    const native = [...holder.querySelectorAll(':scope > .drawer > .drawer-content.openDrawer:not([hidden]):not([data-tle-quick-panel])')];
    if (!engine && !native.length) return false;
    if (engine) uiNavigation.activate('engine-hub', { source: 'drawer-back' });
    for (const panel of native) {
      if (!panel.classList.contains('openDrawer')) continue;
      const drawer = panel.parentElement;
      const toggle = drawer.querySelector(':scope > .drawer-toggle');
      if (drawer.dataset.tleOwner === 'navigation') toggle?.click();
      else (toggle?.querySelector('.drawer-icon') || toggle)?.click();
    }
    // Native close handlers retain ownership of save/close state. Never force
    // class removal, dispatch Escape, close a conversation, or toggle to chat.
    workspaceHeader.setOverlayOpen(true);
    return true;
  }
  drawerBack.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    try { returnToNavigation(); }
    catch (error) { context.reportError(error, { action: 'navigation.drawer-back' }); }
  }, { signal: context.signal });

  const NAV_EDGE_SWIPE_KEY = 'tle.navigation.edgeSwipe';
  const NAV_WIDTH_KEY = 'tle.sidebarInfo.navWidth';
  function readStoredBoolean(key, fallback) {
    try {
      const value = host.getLegacyStorageItem(key);
      return value == null ? fallback : value === 'true';
    } catch { return fallback; }
  }
  function readStoredWidth() {
    try {
      const value = Number(host.getLegacyStorageItem(NAV_WIDTH_KEY));
      return Number.isFinite(value) && value >= 160 && value <= 420 ? value : 260;
    } catch { return 260; }
  }
  let railWidth = readStoredWidth();
  let edgeSwipeEnabled = readStoredBoolean(NAV_EDGE_SWIPE_KEY, false);
  let edgeSwipeController = null;
  const previousLabelWidth = body.style.getPropertyValue('--layout-nav-label-width');
  const previousInfoWidth = body.style.getPropertyValue('--layout-nav-info-width');
  const previousRequestedWidth = body.style.getPropertyValue('--tle-requested-width');

  function applyRailWidth() {
    for (const [property, value] of [
      ['--layout-nav-label-width', railWidth + 'px'],
      ['--layout-nav-info-width', railWidth + 'px'],
      ['--tle-requested-width', uiNavigation.getMode() === 'icons' ? '68px' : railWidth + 'px'],
    ]) {
      if (body.style.getPropertyValue(property) !== value) body.style.setProperty(property, value);
    }
  }
  function setRailWidth(value) {
    const next = Number(value);
    if (!Number.isFinite(next) || next < 160 || next > 420) return false;
    railWidth = Math.round(next);
    try { host.setLegacyStorageItem(NAV_WIDTH_KEY, String(railWidth)); } catch {}
    applyRailWidth();
    return railWidth;
  }

  const FLOOR_ZERO_MEASURING_ATTRIBUTE = 'data-tle-floor-zero-measuring';
  const FLOOR_ZERO_PADDING_BASE_VAR = '--tle-floor-zero-padding-base';
  const FLOOR_ZERO_MESSAGE_MARGIN_VAR = '--tle-floor-zero-message-margin';
  const FLOOR_ZERO_ROW_GAP_VAR = '--tle-floor-zero-row-gap';
  const floorZeroProperties = [
    FLOOR_ZERO_PADDING_BASE_VAR,
    FLOOR_ZERO_MESSAGE_MARGIN_VAR,
    FLOOR_ZERO_ROW_GAP_VAR,
  ];
  let floorZeroClearanceFrame = 0;
  let floorZeroClearanceTimer = 0;
  let floorZeroClearanceChat = null;
  let previousFloorZeroProperties = null;
  let floorZeroObservedChat = null;
  let floorZeroClearanceObserver = null;
  let floorZeroHasResident = null;

  function clearFloorZeroClearance() {
    // The three geometry variables are private to #chat. Restore the exact
    // inline declarations on root replacement or disposal, not global body.
    const chat = floorZeroClearanceChat;
    if (chat && previousFloorZeroProperties) {
      for (const [property, previous] of previousFloorZeroProperties) {
        if (chat.style.getPropertyValue(property) === previous.value &&
            chat.style.getPropertyPriority(property) === previous.priority) continue;
        if (previous.value) chat.style.setProperty(property, previous.value, previous.priority);
        else chat.style.removeProperty(property);
      }
    }
    floorZeroClearanceChat = null;
    previousFloorZeroProperties = null;
    floorZeroHasResident = null;
  }

  function bindFloorZeroClearance(chat) {
    if (floorZeroClearanceChat === chat) return;
    clearFloorZeroClearance();
    floorZeroClearanceChat = chat;
    previousFloorZeroProperties = new Map(floorZeroProperties.map(property => [property, {
      value: chat.style.getPropertyValue(property),
      priority: chat.style.getPropertyPriority(property),
    }]));
  }

  function syncFloorZeroClearance() {
    if (context.signal.aborted) return;
    const chat = doc.getElementById('chat');
    if (!body.hasAttribute('data-tle-nav') || !chat) {
      clearFloorZeroClearance();
      return;
    }

    bindFloorZeroClearance(chat);
    // TT may virtualize floor 0 out of the DOM; use the first resident message.
    const residentMessage = chat.querySelector(':scope > .mes');
    floorZeroHasResident = Boolean(residentMessage);
    // Exclude only #chat from our clearance rule during the native geometry
    // read. Toggling body would invalidate shell/drawer/sidebar styles too.
    const wasMeasuring = chat.hasAttribute(FLOOR_ZERO_MEASURING_ATTRIBUTE);
    if (!wasMeasuring) chat.setAttribute(FLOOR_ZERO_MEASURING_ATTRIBUTE, '');
    let basePadding = 0;
    let messageMargin = 0;
    let rowGap = 0;
    try {
      // Read every geometry value before restoring the measuring attribute.
      // This avoids a second style/layout invalidation between computed-style reads.
      const chatStyle = win.getComputedStyle(chat);
      const parsedPadding = Number.parseFloat(chatStyle.paddingBlockStart || chatStyle.paddingTop || '0');
      basePadding = Number.isFinite(parsedPadding) ? parsedPadding : 0;
      const display = chatStyle.display || '';
      const flexDirection = String(chatStyle.flexDirection || '');
      const isGrid = display === 'grid' || display === 'inline-grid';
      const isFlexColumn = display.includes('flex') && flexDirection.startsWith('column');
      const parsedRowGap = Number.parseFloat(chatStyle.rowGap || chatStyle.gap || '0');
      rowGap = (isGrid || isFlexColumn) && Number.isFinite(parsedRowGap) ? parsedRowGap : 0;
      if (residentMessage) {
        const messageStyle = win.getComputedStyle(residentMessage);
        const parsedMargin = Number.parseFloat(messageStyle.marginBlockStart || messageStyle.marginTop || '0');
        messageMargin = Number.isFinite(parsedMargin) ? parsedMargin : 0;
      }
    } finally {
      if (!wasMeasuring) chat.removeAttribute(FLOOR_ZERO_MEASURING_ATTRIBUTE);
    }

    for (const [property, value] of [
      [FLOOR_ZERO_PADDING_BASE_VAR, basePadding + 'px'],
      [FLOOR_ZERO_MESSAGE_MARGIN_VAR, messageMargin + 'px'],
      [FLOOR_ZERO_ROW_GAP_VAR, rowGap + 'px'],
    ]) {
      if (chat.style.getPropertyValue(property) !== value ||
          chat.style.getPropertyPriority(property)) chat.style.setProperty(property, value);
    }
  }

  function queueFloorZeroClearanceSync() {
    if (context.signal.aborted || floorZeroClearanceFrame || floorZeroClearanceTimer) return;
    const run = context.performance?.wrapCallback?.('navigation.floor-zero.frame', () => {
      floorZeroClearanceFrame = 0;
      floorZeroClearanceTimer = 0;
      syncFloorZeroClearance();
    }) || (() => {
      floorZeroClearanceFrame = 0;
      floorZeroClearanceTimer = 0;
      syncFloorZeroClearance();
    });
    if (typeof win.requestAnimationFrame === 'function') {
      floorZeroClearanceFrame = win.requestAnimationFrame(run);
    } else {
      floorZeroClearanceTimer = win.setTimeout(run, 16);
    }
  }

  function observeFloorZeroChat() {
    const chat = doc.getElementById('chat');
    if (chat === floorZeroObservedChat) return;
    floorZeroClearanceObserver?.disconnect();
    floorZeroClearanceObserver = null;
    floorZeroObservedChat = chat;
    floorZeroHasResident = null;
    if (chat && typeof win.MutationObserver === 'function') {
      floorZeroClearanceObserver = new win.MutationObserver(() => {
        if (context.signal.aborted || floorZeroObservedChat !== chat) return;
        // Virtualization swaps resident messages during scrolling. Clearance is
        // shared chat geometry, not a measurement of each resident's identity.
        // Recompute only when a representative becomes available or disappears.
        // Explicit chat, theme, viewport and rail changes still invalidate it.
        const hasResident = Boolean(chat.querySelector(':scope > .mes'));
        if (hasResident !== floorZeroHasResident) queueFloorZeroClearanceSync();
      });
      floorZeroClearanceObserver.observe(chat, { childList: true });
    }
    queueFloorZeroClearanceSync();
  }

  function ensureRailLayout() {
    const nativeDrawers = [...holder.querySelectorAll(':scope > .drawer')]
      .filter(drawer => drawer.dataset.tleOwner !== 'navigation');
    const anchor = nativeDrawers.at(-1) || holder.querySelector(':scope > #tle-workspace-header');
    const children = [...holder.children];
    const afterAnchor = anchor ? children.slice(children.indexOf(anchor) + 1) : children;
    const items = uiNavigation.list();
    // Global Search is a workspace-header action, not a navigation permission.
    // Keep every registered navigation item present regardless of search visibility.
    const before = items.filter(item => item.placement !== 'after-info');
    const after = items.filter(item => item.placement === 'after-info');
    const findNode = item => holder.querySelector(':scope > [data-nav-id="' + item.id + '"]');
    const station = holder.querySelector(':scope > .tle-sidebar-info');
    const desired = [
      ...before.map(findNode).filter(Boolean),
      ...(station ? [station] : []),
      ...after.map(findNode).filter(Boolean),
    ];
    if (desired.every((node, index) => afterAnchor[index] === node)) return;
    const managed = new Set(desired);
    const reference = afterAnchor.find(node => !managed.has(node)) || null;
    for (const node of desired) holder.insertBefore(node, reference);
  }

  function applyMode(mode) {
    const next = MODE_SET.has(mode) ? mode : 'icons';
    if (body.dataset.tleV3Nav !== next) body.dataset.tleV3Nav = next;
    if (body.dataset.tleNav !== next) body.dataset.tleNav = next;
    queueFloorZeroClearanceSync();
    return next;
  }
  const storedMode = context.settings.get('mode', null);
  let legacyMode = null;
  let legacyDesktopLabels = false;
  try { legacyMode = host.getLegacyStorageItem('tle.navigationMode'); } catch {}
  try { legacyDesktopLabels = host.getLegacyStorageItem('tle.desktopNavLabels') === 'true'; } catch {}
  const initialMode = MODE_SET.has(storedMode)
    ? storedMode
    : MODE_SET.has(legacyMode)
      ? legacyMode
      : (legacyDesktopLabels ? 'labels' : 'icons');
  uiNavigation.setMode(initialMode);
  applyMode(uiNavigation.getMode());

  function syncNativeLabels() {
    const drawers = [...holder.querySelectorAll(':scope > .drawer')]
      .filter(drawer => drawer.dataset.tleOwner !== 'navigation');
    for (const [index, drawer] of drawers.entries()) {
      const toggle = drawer.querySelector(':scope > .drawer-toggle');
      if (!toggle) continue;
      let label = drawer.querySelector(':scope > .tle-drawer-label');
      if (!label) {
        label = doc.createElement('span');
        label.className = 'tle-drawer-label';
        label.setAttribute('role', 'button');
        label.tabIndex = 0;
        drawer.appendChild(label);
      }
      const value = drawerLabel(drawer, index);
      if (label.textContent !== value) label.textContent = value;
      if (label.title !== value) label.title = value;
    }
  }

  function createTleEngineMark() {
    const mark = doc.createElement('span');
    mark.className = 'tle-engine-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = `<svg viewBox="0 0 64 64" focusable="false" aria-hidden="true">
      <defs>
        <linearGradient id="tle-v3-engine-petal" x1="20" y1="14" x2="45" y2="51" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="var(--SmartThemeQuoteColor, #E8C7D4)"/>
          <stop offset=".55" stop-color="var(--SmartThemeQuoteColor, #C994A7)" stop-opacity=".82"/>
          <stop offset="1" stop-color="var(--SmartThemeBodyColor, #986176)" stop-opacity=".72"/>
        </linearGradient>
        <linearGradient id="tle-v3-engine-ring" x1="15" y1="13" x2="49" y2="51" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="var(--SmartThemeQuoteColor, #E8C7D4)"/>
          <stop offset="1" stop-color="var(--SmartThemeBodyColor, #89566A)"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="24" fill="none" stroke="url(#tle-v3-engine-ring)" stroke-width="1.7" opacity=".9"/>
      <circle cx="32" cy="32" r="18.5" fill="none" stroke="currentColor" stroke-opacity=".16"/>
      <g transform="translate(32 32)" fill="url(#tle-v3-engine-petal)">
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z"/>
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(90)"/>
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(180)"/>
        <path d="M0-15C7-15 10-8 7-2C5 2 2 4 0 9C-2 4-5 2-7-2C-10-8-7-15 0-15Z" transform="rotate(270)"/>
      </g>
      <rect x="27.5" y="27.5" width="9" height="9" rx="2" transform="rotate(45 32 32)" fill="var(--SmartThemeBodyColor, #FFF4F8)" stroke="var(--SmartThemeQuoteColor, #A9788B)" stroke-width=".8"/>
      <circle cx="49" cy="48" r="4.2" fill="var(--SmartThemeBlurTintColor, #21181D)" stroke="var(--SmartThemeQuoteColor, #C994A7)" stroke-width="1.3"/>
      <circle cx="49" cy="48" r="2" fill="var(--SmartThemeQuoteColor, #E6B5C5)"/>
    </svg>`;
    return mark;
  }

  function createNavigationNode(item) {
    const placement = item.placement === 'after-info' ? 'after-info' : 'before-info';
    if (item.id === 'engine-hub' || item.icon === 'tle-engine-mark') {
      const section = doc.createElement('section');
      section.id = 'tle-nav-entry';
      section.className = 'tle-v3-nav-engine';
      section.dataset.tleOwner = 'navigation';
      section.dataset.navId = item.id;
      section.dataset.placement = placement;
      const button = doc.createElement('button');
      button.type = 'button';
      button.title = item.label;
      button.setAttribute('aria-label', item.label);
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-controls', 'tle-control-panel');
      const copy = doc.createElement('span');
      copy.className = 'tle-engine-copy';
      const strong = doc.createElement('strong');
      strong.textContent = 'TLE';
      const small = doc.createElement('small');
      small.textContent = 'Engine Hub';
      copy.append(strong, small);
      button.append(createTleEngineMark(), copy);
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        try { uiNavigation.activate(item.id, { source: 'navigation' }); }
        catch (error) { context.reportError(error, { action: 'navigation.activate', item: item.id }); }
      });
      section.appendChild(button);
      return section;
    }

    const drawer = doc.createElement('div');
    drawer.className = 'drawer tle-v3-nav-owned-drawer';
    drawer.dataset.tleOwner = 'navigation';
    drawer.dataset.navId = item.id;
    drawer.dataset.placement = placement;
    if (item.id === 'organizer') drawer.id = 'tle-organizer-entry';

    // Match Tavern's native Drawer contract: a div toggle and div icon,
    // not a button/i pair with a different sizing and alignment model.
    const toggle = doc.createElement('div');
    toggle.className = 'drawer-toggle interactable';
    toggle.tabIndex = 0;
    toggle.setAttribute('role', 'button');
    toggle.title = item.label;
    toggle.setAttribute('aria-label', item.label);
    toggle.setAttribute('aria-expanded', 'false');
    const icon = doc.createElement('div');
    icon.className = 'drawer-icon ' + String(item.icon || 'fa-solid fa-circle') + ' interactable closedIcon';
    if (item.id === 'organizer') icon.id = 'tle-organizer-toggle';
    icon.setAttribute('aria-hidden', 'true');
    toggle.appendChild(icon);
    toggle.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      event.stopPropagation();
      toggle.click();
    });
    toggle.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      try { uiNavigation.activate(item.id, { source: 'navigation' }); }
      catch (error) { context.reportError(error, { action: 'navigation.activate', item: item.id }); }
    });
    const label = doc.createElement('span');
    label.className = 'tle-drawer-label';
    label.textContent = item.label;
    label.title = item.label;
    label.setAttribute('role', 'button');
    label.tabIndex = 0;
    drawer.append(toggle, label);
    return drawer;
  }

  function renderItems() {
    const items = uiNavigation.list();
    const existing = new Map([...holder.children]
      .filter(node => node.dataset?.navId)
      .map(node => [node.dataset.navId, node]));
    for (const item of items) {
      let node = existing.get(item.id);
      if (!node) node = createNavigationNode(item);
      else {
        node.dataset.placement = item.placement === 'after-info' ? 'after-info' : 'before-info';
        if (item.id === 'engine-hub') {
          const button = node.querySelector('button');
          if (button) { button.title = item.label; button.setAttribute('aria-label', item.label); }
        } else {
          const label = node.querySelector(':scope > .tle-drawer-label');
          const toggle = node.querySelector(':scope > .drawer-toggle');
          const icon = toggle?.querySelector(':scope > .drawer-icon');
          if (label) { label.textContent = item.label; label.title = item.label; }
          const expanded = Boolean(node.querySelector(':scope > .drawer-content.openDrawer'));
          if (toggle) {
            toggle.title = item.label;
            toggle.setAttribute('aria-label', item.label);
            toggle.setAttribute('aria-expanded', String(expanded));
          }
          if (icon) {
            icon.className = 'drawer-icon ' + String(item.icon || 'fa-solid fa-circle')
              + ' interactable ' + (expanded ? 'openIcon' : 'closedIcon');
            if (item.id === 'organizer') icon.id = 'tle-organizer-toggle';
          }
        }
      }
      if (node.parentElement !== holder) holder.appendChild(node);
      existing.delete(item.id);
    }
    for (const stale of existing.values()) stale.remove();
    ensureRailLayout();
  }

  function edgeSwipeDirection(start, end, elapsed) {
    if (!start || !end || elapsed > 800 || elapsed < 0) return false;
    const dx = end.clientX - start.clientX, dy = end.clientY - start.clientY;
    return (start.open ? dx <= -64 : dx >= 64)
      && Math.abs(dy) <= 38 && Math.abs(dx) >= Math.abs(dy) * 1.8;
  }
  function edgeSwipeAllowed() {
    if (!edgeSwipeEnabled || !workspaceHeader.isHamburgerActive()
      || workspaceHeader.getSettings().docked || workspaceHeader.isSearchOpen()) return false;
    if (body.hasAttribute('data-tle-external-surface')
      || body.classList.contains('tle-global-search-open')
      || body.classList.contains('tle-quick-modal-open')
      || doc.querySelector('dialog[open], .popup.openDrawer')) return false;
    const nativeGesture = doc.querySelector('#swipe_navigation, [data-setting="swipe_navigation"]');
    if (nativeGesture?.checked) return false;
    for (const drawer of doc.querySelectorAll('.drawer-content.openDrawer:not(.pinnedOpen)')) {
      if (drawer.closest('#top-settings-holder')) continue;
      const style = win.getComputedStyle(drawer);
      if (drawer.getClientRects().length && style.display !== 'none' && style.visibility !== 'hidden') return false;
    }
    const viewport = win.visualViewport;
    if (viewport && (viewport.scale > 1.05 || viewport.height < doc.documentElement.clientHeight * .75)) return false;
    return true;
  }
  function blockedSwipeTarget(target) {
    if (!target?.closest) return true;
    if (target.closest('input, textarea, select, button, a, [role="button"], [contenteditable], pre, code, table, .swipe_left, .swipe_right, [role="slider"], [data-tle-quick-panel], .popup, dialog, #form_sheld')) return true;
    for (let element = target; element && element !== body; element = element.parentElement) {
      if (element.scrollWidth <= element.clientWidth + 2) continue;
      const overflow = win.getComputedStyle(element).overflowX;
      if (overflow === 'auto' || overflow === 'scroll') return true;
    }
    return false;
  }
  function syncEdgeSwipe() {
    edgeSwipeController?.abort();
    edgeSwipeController = null;
    if (!edgeSwipeEnabled || context.signal.aborted) return;
    const controller = new win.AbortController();
    edgeSwipeController = controller;
    const listenerOptions = { capture: true, passive: true, signal: controller.signal };
    let start = null;
    const clear = () => { start = null; };
    const findTouch = (list, identifier) => Array.from(list || []).find(touch => touch.identifier === identifier);
    doc.addEventListener('touchstart', event => {
      clear();
      if (!edgeSwipeAllowed() || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const open = workspaceHeader.isOverlayOpen();
      if (open) {
        if (!event.target?.closest?.('#top-settings-holder')) return;
      } else if (touch.clientX < 0 || touch.clientX > 28) return;
      if (blockedSwipeTarget(event.target)) return;
      start = { identifier: touch.identifier, clientX: touch.clientX, clientY: touch.clientY,
        open, time: win.performance?.now?.() ?? Date.now() };
    }, listenerOptions);
    doc.addEventListener('touchmove', event => {
      if (!start) return;
      const touch = findTouch(event.touches, start.identifier);
      if (event.touches.length !== 1 || !touch) return clear();
      const dx = touch.clientX - start.clientX, dy = touch.clientY - start.clientY;
      if (Math.abs(dy) > 38 || (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.2)
        || (start.open ? dx > 16 : dx < -16)) clear();
    }, listenerOptions);
    doc.addEventListener('touchend', event => {
      const origin = start;
      clear();
      if (!origin || event.touches.length || !edgeSwipeAllowed()
        || origin.open !== workspaceHeader.isOverlayOpen()) return;
      const touch = findTouch(event.changedTouches, origin.identifier);
      const elapsed = (win.performance?.now?.() ?? Date.now()) - origin.time;
      if (edgeSwipeDirection(origin, touch, elapsed)) workspaceHeader.setOverlayOpen(!origin.open);
    }, listenerOptions);
    doc.addEventListener('touchcancel', clear, listenerOptions);
    win.addEventListener('blur', clear, listenerOptions);
    context.signal.addEventListener('abort', () => controller.abort(), { once: true });
  }
  function setEdgeSwipeEnabled(value) {
    edgeSwipeEnabled = Boolean(value);
    try { host.setLegacyStorageItem(NAV_EDGE_SWIPE_KEY, String(edgeSwipeEnabled)); } catch {}
    syncEdgeSwipe();
    return edgeSwipeEnabled;
  }
  function setGlobalSearchEnabled(value) {
    const enabled = workspaceHeader.setGlobalSearchEnabled(value);
    renderItems();
    return enabled;
  }
  function setPcHamburgerEnabled(value) {
    return workspaceHeader.setPcHamburgerEnabled(value);
  }
  function setOverlayOpen(open) {
    return workspaceHeader.setOverlayOpen(Boolean(open));
  }
  function getStatus() {
    return Object.freeze({ mode: uiNavigation.getMode(), ...workspaceHeader.getSettings(), edgeSwipeEnabled, railWidth });
  }

  const unsubscribeItems = uiNavigation.subscribe(change => {
    if (change.type === 'mode') {
      applyMode(change.mode);
      context.settings.set('mode', change.mode);
      try { host.setLegacyStorageItem('tle.navigationMode', change.mode); } catch {}
      applyRailWidth();
    }
    renderItems();
  });
  const onFloorZeroChatChanged = () => {
    observeFloorZeroChat();
    queueFloorZeroClearanceSync();
  };
  win.addEventListener('chat_changed', onFloorZeroChatChanged, { signal: context.signal });
  win.addEventListener('resize', queueFloorZeroClearanceSync, { passive: true, signal: context.signal });
  doc.addEventListener('change', event => {
    if (event.target?.id === 'themes') queueFloorZeroClearanceSync();
  }, { capture: true, signal: context.signal });
  observeFloorZeroChat();
  queueFloorZeroClearanceSync();

  const unregisterNavigationSurface = surfaces.register('navigation', holder);
  const unregisterTopBarSurface = surfaces.register('top-bar', topBar);

  const observedNativeDrawers = new WeakSet();
  let observer = null;
  function isNavigationOwnedMutationNode(node) {
    return node?.nodeType === 1
      && Boolean(node.matches?.('[data-tle-owner="navigation"], .tle-sidebar-info, .tle-drawer-label'));
  }
  function observeNativeDrawerChildren() {
    if (!observer) return;
    for (const drawer of holder.querySelectorAll(':scope > .drawer')) {
      if (drawer.dataset.tleOwner === 'navigation' || observedNativeDrawers.has(drawer)) continue;
      observedNativeDrawers.add(drawer);
      // Drawer labels depend on direct panel/toggle children, not mutations inside
      // the panel's message lists, settings forms or other nested content.
      observer.observe(drawer, { childList: true });
    }
  }
  let syncFrame = 0;
  function queueSync() {
    if (syncFrame || context.signal.aborted) return;
    syncFrame = win.requestAnimationFrame(() => {
      syncFrame = 0;
      if (context.signal.aborted) return;
      ensureRailLayout();
      syncNativeLabels();
      renderItems();
      observeNativeDrawerChildren();
      queueFloorZeroClearanceSync();
    });
  }
  observer = new win.MutationObserver(records => {
    const relevant = records.some(record => {
      const target = record.target;
      const isHolderChildList = target === holder;
      const isNativeDrawerChildList = target?.parentElement === holder
        && target.classList?.contains('drawer')
        && target.dataset.tleOwner !== 'navigation';
      if (!isHolderChildList && !isNativeDrawerChildList) return false;
      const changedNodes = [...(record.addedNodes || []), ...(record.removedNodes || [])];
      return changedNodes.some(node => node.nodeType === 1 && !isNavigationOwnedMutationNode(node));
    });
    if (relevant) queueSync();
  });
  // Only the rail's direct children and each native drawer's direct children can
  // change the rail order or its labels. Nested panel updates must not rebuild it.
  observer.observe(holder, { childList: true });
  observeNativeDrawerChildren();

  holder.addEventListener('click', event => {
    const label = event.target.closest?.('.tle-drawer-label');
    if (!label || !holder.contains(label)) return;
    event.preventDefault();
    event.stopPropagation();
    label.parentElement?.querySelector(':scope > .drawer-toggle')?.click();
  }, { signal: context.signal });
  holder.addEventListener('keydown', event => {
    const label = event.target.closest?.('.tle-drawer-label');
    if (!label || !holder.contains(label) || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    if (!event.repeat) label.parentElement?.querySelector(':scope > .drawer-toggle')?.click();
  }, { signal: context.signal });

  ensureRailLayout();
  syncNativeLabels();
  renderItems();
  applyRailWidth();
  syncEdgeSwipe();

  const api = Object.freeze({ setGlobalSearchEnabled, setPcHamburgerEnabled, setEdgeSwipeEnabled, setRailWidth, setOverlayOpen, getStatus });
  const dispose = () => {
    edgeSwipeController?.abort();
    edgeSwipeController = null;
    floorZeroClearanceObserver?.disconnect();
    floorZeroClearanceObserver = null;
    if (floorZeroClearanceFrame && typeof win.cancelAnimationFrame === 'function') win.cancelAnimationFrame(floorZeroClearanceFrame);
    if (floorZeroClearanceTimer) win.clearTimeout(floorZeroClearanceTimer);
    floorZeroClearanceFrame = 0;
    floorZeroClearanceTimer = 0;
    clearFloorZeroClearance();
    observer.disconnect();
    if (syncFrame) win.cancelAnimationFrame(syncFrame);
    unsubscribeItems();
    unregisterTopBarSurface();
    unregisterNavigationSurface();
    drawerBack.remove();
    workspaceHeader.destroy();
    holder.querySelectorAll(':scope > [data-tle-owner="navigation"]').forEach(node => node.remove());
    holder.querySelectorAll(':scope > .drawer > .tle-drawer-label').forEach(node => node.remove());
    style.remove();
    if (previousMode === null) body.removeAttribute('data-tle-v3-nav');
    else body.setAttribute('data-tle-v3-nav', previousMode);
    if (previousLegacyMode === null) body.removeAttribute('data-tle-nav');
    else body.setAttribute('data-tle-nav', previousLegacyMode);
    if (previousWidth) body.style.setProperty('--tle-v3-rail-width', previousWidth);
    else body.style.removeProperty('--tle-v3-rail-width');
    if (previousLabelWidth) body.style.setProperty('--layout-nav-label-width', previousLabelWidth);
    else body.style.removeProperty('--layout-nav-label-width');
    if (previousInfoWidth) body.style.setProperty('--layout-nav-info-width', previousInfoWidth);
    else body.style.removeProperty('--layout-nav-info-width');
    if (previousRequestedWidth) body.style.setProperty('--tle-requested-width', previousRequestedWidth);
    else body.style.removeProperty('--tle-requested-width');
  };
  return Object.freeze({ api, dispose });
}

export const NAVIGATION_PACKAGE = Object.freeze({
  id: 'navigation',
  apiVersion: 3,
  dependencies: Object.freeze([]),
  description: 'Native left navigation shell with deterministic pre/post Information Station mount slots.',
});

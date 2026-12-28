var TLEPackages;
(TLEPackages ||= {}).hostWorkspaces = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // runtime/features/host-workspaces/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    definition: () => definition
  });

  // runtime/features/host-workspaces/styles.js
  var STYLE = `/* ==========================================
         USER LAYOUT CSS \u2014 canonical base layer
         Integrated from the supplied current stylesheet.
         Keep base shell, gallery, character detail, hotswap and persona rules here.
         ========================================== */
/* ==========================================
   TAVERN LAYOUT ENGINE
   DESKTOP WORKSPACE
   ========================================== */

/* ==========================================
   \xA7 00. GLOBAL VARIABLES
   ========================================== */

:root {
  --gallery-card-min-width: 190px;
  --gallery-card-gap: 16px;
  --gallery-image-ratio: 2 / 3;

  --tle-persona-card-min: 160px;
  --tle-persona-card-gap: 14px;
  --tle-persona-avatar-ratio: 2 / 3;
}

@media screen and (width > 1000px) {

  /* ==========================================
     \xA7 01. CHARACTER GALLERY
     ========================================== */

  /* ---------- 01.1 Grid mode ---------- */

  body.charListGrid #right-nav-panel #rm_print_characters_block {
    display: grid;
    grid-template-columns: repeat( auto-fill, minmax(min(100%, var(--gallery-card-min-width)), 1fr) );
    grid-auto-flow: row;
    grid-auto-rows: max-content;
    align-content: start;
    align-items: center !important;
    gap: var(--gallery-card-gap);
    width: 100%;
    padding: 8px;
    box-sizing: border-box;
  }

  body.charListGrid #right-nav-panel #rm_print_characters_block > .character_select,
  body.charListGrid #right-nav-panel #rm_print_characters_block > .group_select,
  body.charListGrid #right-nav-panel #rm_print_characters_block > .bogus_folder_select {
    width: 100%;
    min-width: 0;
    max-width: none;
    margin: 0;
    box-sizing: border-box;
  }

  body.charListGrid #right-nav-panel #rm_print_characters_block > .bogus_folder_select { grid-column: 1 / -1; }

  body.charListGrid #right-nav-panel #rm_print_characters_block > .character_select {
    display: flex;
    flex-direction: column;
    align-items: center !important;
    align-self: start;
    height: auto;
    min-height: 0;
    padding: 0;
  }

  body.charListGrid #right-nav-panel .character_select > .avatar {
    display: block;
    position: relative;
    flex: 0 0 auto;
    width: 100%;
    max-width: none;
    height: auto;
    aspect-ratio: var(--gallery-image-ratio);
    overflow: hidden;
  }

  body.charListGrid #right-nav-panel .character_select > .avatar img {
    display: block;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    object-fit: cover;
    object-position: center;
  }

  body.charListGrid #right-nav-panel .character_select > .character_select_container {
    display: flex;
    flex: 0 0 auto;
    flex-direction: column;
    align-items: center;
    align-self: stretch;
    width: 100%;
    min-width: 0;
    max-width: none;
    height: auto;
    margin: 0;
    padding: 12px;
    box-sizing: border-box;
  }

  body.charListGrid #right-nav-panel .character_select .character_name_block {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    width: 100%;
    min-width: 0;
    max-width: none;
  }

  body.charListGrid #right-nav-panel .character_select .ch_name {
    display: block;
    width: 100%;
    min-width: 0;
    font-size: 1.05em;
    font-weight: 650;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }

  body.charListGrid #right-nav-panel .character_select .ch_avatar_url { display: none !important; }

  body.charListGrid #right-nav-panel .character_select .ch_description:not(:empty) {
    display: -webkit-box !important;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-height: 1.55;
  }

  /* ---------- 01.2 Compact list mode ---------- */

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-flow: row;
    grid-auto-rows: max-content;
    align-content: start;
    align-items: start;
    gap: 8px 12px;
    width: 100%;
    padding: 8px;
    box-sizing: border-box;
  }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .character_select,
  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .group_select,
  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .bogus_folder_select {
    width: 100%;
    min-width: 0;
    max-width: none;
    margin: 0;
    box-sizing: border-box;
  }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .bogus_folder_select { grid-column: 1 / -1; }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .character_select {
    display: flex;
    flex-direction: row;
    flex-wrap: nowrap;
    align-items: center;
    align-self: start;
    height: auto;
    min-height: 90px;
  }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .character_select > .avatar {
    display: block;
    position: relative;
    flex: 0 0 60px;
    width: 60px;
    min-width: 60px;
    max-width: 60px;
    height: 90px;
    margin: 0;
    overflow: hidden;
  }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .character_select > .avatar img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  body:not(.charListGrid) #right-nav-panel #rm_print_characters_block > .character_select > .character_select_container {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    align-items: flex-start;
    width: auto;
    min-width: 0;
    max-width: none;
    height: auto;
    padding: 8px 10px;
    box-sizing: border-box;
  }

  body:not(.charListGrid) #right-nav-panel .character_select .character_name_block {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px;
    width: 100%;
    min-width: 0;
  }

  body:not(.charListGrid) #right-nav-panel .character_select .ch_name {
    min-width: 0;
    max-width: 100%;
    overflow-wrap: anywhere;
  }
}

/* ==========================================
   \xA7 02. CHARACTER DETAIL
   ========================================== */

/* ---------- 02.1 Form columns ---------- */

#right-nav-panel #rm_ch_create_block #form_create {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 16px;

  #avatar-and-name-block,
  #spoiler_free_desc,
  #creators_note_desc_hidden,
  #hidden-divs { grid-column: 1 / -1; }

  #descriptionWrapper {
    grid-column: 1;
    min-width: 0;
  }

  #firstMessageWrapper {
    grid-column: 2;
    min-width: 0;
  }
}

/* ---------- 02.2 Avatar and identity ---------- */

#right-nav-panel #avatar-and-name-block .expander {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  align-items: start;
  gap: 12px 18px !important;
}

#right-nav-panel #avatar-and-name-block .expander #avatar_div { display: contents !important; }

#right-nav-panel #avatar-and-name-block #avatar_div_div {
  grid-column: 1;
  grid-row: 1 / span 2;
  width: 150px;
  height: auto;
  aspect-ratio: 2 / 3;
  margin: 0;
  overflow: hidden;

  img {
    display: block;
    width: 100%;
    height: 100%;
    aspect-ratio: 2 / 3;
    object-fit: cover;
  }
}

/* ---------- 02.3 Avatar controls ---------- */

#right-nav-panel #avatar-and-name-block #avatar_controls {
  grid-column: 2;
  grid-row: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  min-width: 0;

  .form_create_bottom_buttons_block {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  label {
    width: 100%;
    min-width: 0;
  }
}

/* ---------- 02.4 Tags ---------- */

#right-nav-panel #avatar-and-name-block #tags_div {
  grid-column: 2;
  grid-row: 2;
  min-width: 0;
}

/* ---------- 02.5 Narrow detail layout ---------- */

@media screen and (max-width: 650px) {
  #right-nav-panel #rm_ch_create_block #form_create {
    grid-template-columns: minmax(0, 1fr);

    #descriptionWrapper,
    #firstMessageWrapper { grid-column: 1; }
  }

  #right-nav-panel #avatar-and-name-block .expander {
    grid-template-columns: 105px minmax(0, 1fr);
    gap: 10px 12px;
  }

  #right-nav-panel #avatar-and-name-block #avatar_div_div { width: 105px; }
}

/* ==========================================
   \xA7 03. CHARACTER HOTSWAP
   ========================================== */

/* ---------- 03.1 Wrapper ---------- */

#HotSwapWrapper {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  margin: 0;
}

/* ---------- 03.2 Horizontal avatar strip ---------- */

#HotSwapWrapper .avatars_inline:has(.avatar) {
  display: flex;
  flex-wrap: nowrap;
  justify-content: flex-start;
  gap: 12px;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  padding-bottom: 5px;
  overflow-x: auto;
  overflow-y: hidden;
}

body.big-avatars #HotSwapWrapper .avatars_inline:has(.avatar) { min-height: calc(6px + var(--avatar-base-height) * var(--big-avatar-height-factor) + 2 * var(--avatar-base-border-radius)); }

/* ==========================================
   \xA7 04. USER PERSONA GALLERY
   ========================================== */

@media screen and (width > 1000px) {

  /* ---------- 04.1 Grid mode ---------- */

  #user_avatar_block.gridView {
    display: grid;
    grid-template-columns: repeat( auto-fill, minmax(min(100%, var(--tle-persona-card-min)), 1fr) );
    grid-auto-rows: max-content;
    align-content: start;
    align-items: start;
    gap: var(--tle-persona-card-gap);
    width: 100%;
    min-width: 0;
  }

  #user_avatar_block.gridView > .avatar-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    min-width: 0;
    max-width: none;
    height: auto;
    margin: 0;
    box-sizing: border-box;
  }

  #user_avatar_block.gridView > .avatar-container > .avatar {
    flex: 0 0 auto;
    align-self: stretch;
    width: 100%;
    min-width: 0;
    max-width: none;
    height: auto;
    aspect-ratio: var(--tle-persona-avatar-ratio);
    overflow: hidden;
  }

  #user_avatar_block.gridView > .avatar-container > .avatar img {
    display: block;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    object-fit: cover;
  }

  #user_avatar_block.gridView .character_select_container {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    width: 100%;
    min-width: 0;
    max-width: none;
    height: auto;
  }

  #user_avatar_block.gridView .character_name_block {
    width: 100%;
    min-width: 0;
  }

  #user_avatar_block.gridView .ch_name { overflow-wrap: anywhere; }

  /* ---------- 04.2 Compact list mode ---------- */

  #user_avatar_block:not(.gridView) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: max-content;
    align-content: start;
    gap: 8px 12px;
    width: 100%;
    min-width: 0;
  }

  #user_avatar_block:not(.gridView) > .avatar-container {
    display: flex;
    flex-direction: row;
    align-items: center;
    width: 100%;
    min-width: 0;
    max-width: none;
    height: auto;
    margin: 0;
    box-sizing: border-box;
  }

  #user_avatar_block:not(.gridView) > .avatar-container > .avatar {
    flex: 0 0 60px;
    width: 60px;
    min-width: 60px;
    height: 90px;
    overflow: hidden;
  }

  #user_avatar_block:not(.gridView) > .avatar-container > .avatar img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  #user_avatar_block:not(.gridView) .character_select_container {
    flex: 1 1 auto;
    width: auto;
    min-width: 0;
    max-width: none;
  }
}

@media screen and (max-width: 1000px) {
  .welcomePanel:has(.showMoreChats) { margin-block-start: var(--topBarBlockSize); }
}

      /* ==========================================
         ENGINE WORKSPACE LAYER
         Runtime-only rules for the preset/character split workspaces.
         ========================================== */

      /* Preset workspace: retain native controls and prompt-manager nodes; only reorganize their containers. */
      @media screen and (width > 1000px) {
        #left-nav-panel.tle-preset-wide {
          --tle-drawer-width: var(--tle-preset-panel-width);
          min-width: 0 !important;
          max-width: none !important;
          overflow-x: hidden;
        }
        /*
         * Scroll ownership:
         * #left-nav-panel is the fixed viewport.
         * .scrollableInner and #ai_response_configuration become layout shells,
         * not scroll containers. Each workspace column owns its own scrollbar.
         */
        /* \u4FDD\u7559\u9152\u9986\u539F\u751F\u62BD\u5C49\u5F00\u5173\uFF1A\u95ED\u5408\u65F6\u5FC5\u987B\u9690\u85CF\uFF0C\u5C55\u5F00\u65F6\u624D\u542F\u7528\u53CC\u680F\u5E03\u5C40\u3002 */
        #left-nav-panel.tle-preset-wide.closedDrawer {
          display: none !important;
        }
        #left-nav-panel.tle-preset-wide.openDrawer {
          display: flex;
          flex-direction: column;
          min-height: 0;
          overflow: hidden;
        }
        #left-nav-panel.tle-preset-wide > .scrollableInner {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          min-height: 0;
          height: auto;
          overflow: hidden;
        }
        #left-nav-panel.tle-preset-wide #ai_response_configuration {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          min-height: 0;
          height: 100%;
          overflow: hidden;
        }
        #tle-preset-workspace {
          display: grid;
          grid-template-columns: minmax(340px, .88fr) minmax(480px, 1.12fr);
          align-items: stretch;
          gap: clamp(12px, 1.4vw, 22px);
          flex: 1 1 auto;
          min-height: 0;
          height: 100%;
          width: 100%;
          min-width: 0;
          box-sizing: border-box;
          overflow: hidden;
        }
        #tle-preset-settings, #tle-preset-prompts {
          display: block;
          min-width: 0;
          min-height: 0;
          width: 100%;
          height: 100%;
          box-sizing: border-box;
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-gutter: stable;
        }
        #tle-preset-prompts > .range-block { width: 100%; min-width: 0; }
        #tle-preset-prompts #completion_prompt_manager { width: 100%; min-width: 0; }

        /* Character workspace: use a dedicated wide shell for its two-column content. */
        #right-nav-panel.tle-character-wide {
          width: min(calc(var(--sheldWidth, 737px) + 20vw), 82vw, calc(100dvw - 104px)) !important;
          min-width: 0 !important;
          max-width: none !important;
        }
        #right-nav-panel.tle-character-wide.openDrawer {
          display: flex;
          flex-direction: column;
          min-height: 0;
          overflow: hidden;
        }
        #right-nav-panel.tle-character-wide.closedDrawer { display: none !important; }
        #right-nav-panel.tle-character-wide > .scrollableInner {
          flex: 1 1 0;
          align-self: stretch;
          width: 100% !important;
          max-width: none !important;
          min-width: 0 !important;
          min-height: 0;
          height: auto;
          box-sizing: border-box;
          overflow: auto;
        }
        #right-nav-panel.tle-character-wide #rm_ch_create_block,
        #right-nav-panel.tle-character-wide #form_create,
        #right-nav-panel.tle-character-wide #rm_characters_block,
        #right-nav-panel.tle-character-wide #rm_character_import {
          width: 100% !important;
          max-width: none !important;
          min-width: 0 !important;
          box-sizing: border-box;
          align-self: stretch;
        }
        /* Never set display on native editor/form/field wrappers: native toggles own it. */
        #right-nav-panel.tle-character-wide[data-tle-character-selected="true"] > .scrollableInner,
        #right-nav-panel.tle-character-wide #rm_ch_create_block,
        #right-nav-panel.tle-character-wide #form_create {
          min-height: 0;
          overflow: hidden;
        }
        #right-nav-panel.tle-character-wide #rm_ch_create_block,
        #right-nav-panel.tle-character-wide #form_create {
          height: 100%;
          flex: 1 1 auto;
        }
        #right-nav-panel.tle-character-wide #rm_ch_create_block #form_create {
          /* A theme may make the native form a grid. Keep its visibility,
             but make that ancestor a single track rather than a second split. */
          grid-template-columns: minmax(0, 1fr) !important;
          align-items: stretch;
        }
        #tle-character-workspace {
          display: grid;
          grid-column: 1 / -1;
          grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
          gap: clamp(14px, 1.5vw, 24px);
          align-items: stretch;
          flex: 1 1 0;
          width: 100%;
          max-width: none;
          height: 100%;
          min-width: 0;
          min-height: 0;
          box-sizing: border-box;
          overflow: hidden;
        }
        #tle-character-identity, #tle-character-content {
          display: flex;
          flex-direction: column;
          gap: 12px;
          width: 100%;
          min-width: 0;
          min-height: 0;
          box-sizing: border-box;
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-gutter: stable;
        }
        #tle-character-identity > *, #tle-character-content > * { flex-shrink: 0; }
        #tle-character-identity #CharListButtonAndHotSwaps,
        #tle-character-identity #HotSwapWrapper,
        #tle-character-identity #avatar-and-name-block,
        #tle-character-identity #avatar-and-name-block > div,
        #tle-character-identity #avatar_div,
        #tle-character-identity #avatar_controls,
        #tle-character-identity #tags_div,
        #tle-character-identity #spoiler_free_desc,
        #tle-character-content #descriptionWrapper,
        #tle-character-content #firstMessageWrapper {
          min-width: 0 !important;
          width: 100% !important;
          max-width: none !important;
          box-sizing: border-box;
        }
        #tle-character-identity #avatar-and-name-block {
          flex-direction: column !important;
          flex-wrap: nowrap !important;
          gap: 10px;
        }
        #tle-character-identity #avatar-and-name-block > .expander {
          /* Supports both native flex and the theme's grid + display:contents.
             Do not force native display values or interfere with hide/show. */
          grid-template-columns: minmax(0, 1fr) !important;
          grid-template-rows: none !important;
          grid-auto-flow: row;
          row-gap: 10px !important;
        }
        #tle-character-identity #avatar_div_div,
        #tle-character-identity #avatar_controls,
        #tle-character-identity #tags_div {
          grid-column: 1 !important;
          grid-row: auto !important;
        }
        #tle-character-identity #avatar_div {
          flex: 0 0 auto !important;
          flex-direction: column !important;
          flex-wrap: nowrap !important;
          align-items: stretch !important;
          justify-content: flex-start !important;
          height: auto !important;
          gap: 10px;
        }
        #tle-character-identity #avatar_div_div {
          flex: 0 0 auto !important;
          width: min(100%, 320px) !important;
          max-width: 100% !important;
          min-width: 0 !important;
          height: auto !important;
          min-height: 0 !important;
          max-height: none !important;
          aspect-ratio: 2 / 3 !important;
          align-self: center !important;
          justify-self: center;
          margin: 0 !important;
          padding: 0;
          box-sizing: border-box;
          overflow: hidden;
          position: relative;
        }
        #tle-character-identity #avatar_load_preview {
          width: 100% !important;
          height: 100% !important;
          min-width: 0 !important;
          max-width: none !important;
          max-height: none !important;
          position: absolute;
          inset: 0;
          object-fit: cover;
          box-sizing: border-box;
        }
        #tle-character-identity #avatar_controls {
          flex: 0 0 auto !important;
          flex-direction: column !important;
          height: auto !important;
          padding: 0;
          gap: 8px;
          align-items: stretch !important;
        }
        #tle-character-identity #avatar_controls > .buttons_block {
          flex: 0 0 auto !important;
          flex-direction: row !important;
          flex-wrap: wrap !important;
          justify-content: center !important;
          width: 100%;
          min-width: 0;
          height: auto !important;
          gap: 6px;
        }
        #tle-character-identity #avatar_controls > label {
          flex: 0 0 auto !important;
          width: 100%;
          min-width: 0;
          height: auto !important;
        }
        #tle-character-identity #char-management-dropdown,
        #tle-character-identity #tagInput,
        #tle-character-content textarea {
          width: 100%;
          min-width: 0;
          max-width: 100%;
          box-sizing: border-box;
        }
        #tle-character-content #descriptionWrapper,
        #tle-character-content #firstMessageWrapper { flex: 0 0 auto; }
        #tle-character-content #description_textarea { min-height: 280px; }
        #tle-character-content #firstmessage_textarea { min-height: 180px; }
        #tle-character-content .title_restorable { flex-wrap: wrap; gap: 6px; }
      }
`;

  // runtime/features/host-workspaces/index.js
  var STYLE_ID = "tle-v3-host-workspaces-style";
  function makeRecord(document, node, label) {
    const parent = node?.parentNode;
    if (!parent) return null;
    const marker = document.createComment("TLE:" + label + ":original-position");
    parent.insertBefore(marker, node);
    return { node, marker, parent };
  }
  function restoreRecord(record) {
    if (!record?.node || !record.marker?.parentNode) return;
    record.marker.parentNode.insertBefore(record.node, record.marker);
    record.marker.remove();
  }
  function createCharacterState() {
    return {
      applied: false,
      applying: false,
      panel: null,
      root: null,
      form: null,
      editBlock: null,
      grid: null,
      identity: null,
      content: null,
      hotSwap: null,
      hotSwapRecord: null,
      records: [],
      owners: [],
      detailObserver: null,
      detailFrame: 0,
      selected: null,
      nullOwnerId: null
    };
  }
  function createHostWorkspacesModule(context = {}) {
    const host = context.services?.get?.("host");
    const document = host?.hostDocument;
    const window = host?.hostWindow;
    const signal = context.signal;
    if (!document?.body || !window || !signal || signal.aborted) {
      throw new Error("[TLE Host Workspaces] \u7F3A\u5C11\u6709\u6548\u5BBF\u4E3B\u6216\u6A21\u5757\u751F\u547D\u5468\u671F\u3002");
    }
    if (document.getElementById(STYLE_ID)) {
      throw new Error("[TLE Host Workspaces] \u68C0\u6D4B\u5230\u91CD\u590D\u6837\u5F0F\u8282\u70B9\u3002");
    }
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    (document.head || document.documentElement).appendChild(style);
    const media = typeof window.matchMedia === "function" ? window.matchMedia("(min-width: 1001px)") : null;
    let destroyed = false;
    let frame = 0;
    let observer = null;
    const preset = {
      applied: false,
      applying: false,
      panel: null,
      root: null,
      grid: null,
      left: null,
      right: null,
      records: [],
      promptRecord: null
    };
    let character = createCharacterState();
    function isDesktop() {
      if (typeof media?.matches === "boolean") return media.matches;
      return Number(window.innerWidth || 0) > 1e3;
    }
    function report(error, action) {
      try {
        context.reportError?.(error, { module: "host.workspaces", action });
      } catch {
      }
    }
    function restorePresetWorkspace() {
      const state = preset;
      state.panel?.classList.remove("tle-preset-wide");
      if (state.promptRecord) restoreRecord(state.promptRecord);
      for (const record of [...state.records].reverse()) restoreRecord(record);
      for (const column of [state.left, state.right]) {
        if (column && state.root?.isConnected) {
          while (column.firstChild) state.root.insertBefore(column.firstChild, state.grid);
        }
      }
      state.grid?.remove();
      Object.assign(preset, {
        applied: false,
        applying: false,
        panel: null,
        root: null,
        grid: null,
        left: null,
        right: null,
        records: [],
        promptRecord: null
      });
    }
    function applyPresetWorkspace() {
      if (!isDesktop() || destroyed || preset.applied || preset.applying) return false;
      const panel = document.querySelector("#left-nav-panel");
      const scrollable = panel?.querySelector(":scope > .scrollableInner");
      const config = scrollable?.querySelector("#ai_response_configuration");
      const promptManager = config?.querySelector("#completion_prompt_manager");
      if (!panel || !scrollable || !config || !promptManager) return false;
      preset.applying = true;
      try {
        const promptWrapper = promptManager.parentElement;
        if (!promptWrapper) return false;
        const grid = document.createElement("div");
        grid.id = "tle-preset-workspace";
        const left = document.createElement("div");
        left.id = "tle-preset-settings";
        const right = document.createElement("div");
        right.id = "tle-preset-prompts";
        const topLevelBlocks = [...config.children];
        const records = topLevelBlocks.map((node, index) => makeRecord(document, node, "preset-block-" + index)).filter(Boolean);
        const promptRecord = makeRecord(document, promptWrapper, "prompt-manager-wrapper");
        Object.assign(preset, { panel, root: config, grid, left, right, records, promptRecord });
        config.appendChild(grid);
        grid.append(left, right);
        for (const record of records) left.appendChild(record.node);
        right.appendChild(promptWrapper);
        panel.classList.add("tle-preset-wide");
        preset.applied = true;
        return true;
      } catch (error) {
        report(error, "preset.apply");
        restorePresetWorkspace();
        return false;
      } finally {
        preset.applying = false;
      }
    }
    function returnCharacterHotSwap(state) {
      const record = state.hotSwapRecord;
      if (record?.marker.parentNode) record.marker.parentNode.insertBefore(record.node, record.marker.nextSibling);
      for (const item of state.owners) {
        if (item.attribute === null) item.node.removeAttribute("form");
        else item.node.setAttribute("form", item.attribute);
      }
      state.owners = [];
    }
    function updateCharacterMode() {
      const state = character;
      if (!state.applied || state.applying) return;
      const selected = !state.editBlock.hidden && !state.form.hidden && window.getComputedStyle?.(state.editBlock)?.display !== "none" && window.getComputedStyle?.(state.form)?.display !== "none";
      if (selected === state.selected) return;
      state.selected = selected;
      state.panel.dataset.tleCharacterSelected = String(selected);
      if (selected) {
        state.owners = [...state.hotSwap.querySelectorAll("button,fieldset,input,object,output,select,textarea")].map((node) => ({ node, attribute: node.getAttribute("form"), owner: node.form }));
        for (const item of state.owners) {
          if (!item.owner && item.attribute === null) item.node.setAttribute("form", state.nullOwnerId);
        }
        state.identity.prepend(state.hotSwap);
      } else {
        returnCharacterHotSwap(state);
      }
    }
    function restoreCharacterWorkspace() {
      const state = character;
      state.detailObserver?.disconnect();
      if (state.detailFrame) window.cancelAnimationFrame(state.detailFrame);
      state.detailFrame = 0;
      state.panel?.classList.remove("tle-character-wide");
      if (state.panel) delete state.panel.dataset.tleCharacterSelected;
      returnCharacterHotSwap(state);
      for (const record of [...state.records].reverse()) restoreRecord(record);
      if (state.hotSwapRecord) restoreRecord(state.hotSwapRecord);
      for (const column of [state.identity, state.content]) {
        if (column && state.form) {
          while (column.firstChild) state.form.insertBefore(column.firstChild, state.grid);
        }
      }
      if (state.grid && state.form) {
        for (const node of [...state.grid.childNodes]) {
          if (node !== state.identity && node !== state.content) state.form.insertBefore(node, state.grid);
        }
      }
      state.grid?.remove();
      character = createCharacterState();
    }
    function applyCharacterWorkspace() {
      if (!isDesktop() || destroyed || character.applied || character.applying) return false;
      const panel = document.querySelector("#right-nav-panel");
      const root = panel?.querySelector(":scope > .scrollableInner");
      const editBlock = root?.querySelector("#rm_ch_create_block");
      const form = editBlock?.querySelector("#form_create");
      const hotSwap = panel?.querySelector("#CharListButtonAndHotSwaps");
      const avatar = form?.querySelector("#avatar-and-name-block");
      const notes = form?.querySelector("#spoiler_free_desc");
      const description = form?.querySelector("#descriptionWrapper");
      const firstMessage = form?.querySelector("#firstMessageWrapper");
      if (!panel || !root || !editBlock || !form || !hotSwap || !avatar || !notes || !description || !firstMessage) return false;
      if ([avatar, notes, description, firstMessage].some((node) => node.parentNode !== form)) return false;
      if ([...hotSwap.querySelectorAll("button,fieldset,input,object,output,select,textarea")].some((node) => node.form && !node.hasAttribute("form"))) return false;
      for (const id of ["tle-character-identity", "tle-character-content"]) {
        const leftover = document.getElementById(id);
        if (leftover && (leftover.parentNode !== form || leftover.childNodes.length)) return false;
      }
      document.getElementById("tle-character-identity")?.remove();
      document.getElementById("tle-character-content")?.remove();
      const state = createCharacterState();
      Object.assign(state, { applying: true, panel, root, editBlock, form, hotSwap });
      character = state;
      try {
        state.grid = document.createElement("div");
        state.grid.id = "tle-character-workspace";
        state.identity = document.createElement("section");
        state.identity.id = "tle-character-identity";
        state.identity.setAttribute("aria-label", "\u89D2\u8272\u8EAB\u4EFD\u4E0E\u4F5C\u8005\u6CE8\u91CA");
        state.content = document.createElement("section");
        state.content.id = "tle-character-content";
        state.content.setAttribute("aria-label", "\u89D2\u8272\u63CF\u8FF0\u4E0E\u5F00\u573A\u767D");
        state.nullOwnerId = state.identity.id;
        state.hotSwapRecord = makeRecord(document, hotSwap, "character-hotswap");
        const originalChildren = [...form.children];
        state.grid.append(state.identity, state.content);
        form.appendChild(state.grid);
        for (const node of originalChildren) {
          const record = makeRecord(document, node, "character-child-" + state.records.length);
          if (record) state.records.push(record);
          const isContent = node === description || node === firstMessage || node.id === "creators_note_desc_hidden";
          (isContent ? state.content : state.identity).appendChild(node);
        }
        panel.classList.add("tle-character-wide");
        state.applied = true;
        state.applying = false;
        state.detailObserver = new window.MutationObserver(() => {
          if (state.detailFrame || !state.applied) return;
          state.detailFrame = window.requestAnimationFrame(() => {
            state.detailFrame = 0;
            updateCharacterMode();
          });
        });
        for (const node of [editBlock, form]) state.detailObserver.observe(node, {
          attributes: true,
          attributeFilter: ["style", "class", "hidden"]
        });
        updateCharacterMode();
        return true;
      } catch (error) {
        report(error, "character.apply");
        restoreCharacterWorkspace();
        return false;
      } finally {
        state.applying = false;
      }
    }
    const SKIP_MUTATION_SELECTOR = "#chat, #chat-container, #chat-messages, .mes, #bg1, #form_sheld";
    let observedTargets = [];
    function hasElementAddition(nodes) {
      if (!nodes) return false;
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i]?.nodeType === 1) return true;
      }
      return false;
    }
    function isWorkspaceMutationRelevant(record) {
      if (record.type !== "childList" || !hasElementAddition(record.addedNodes)) return false;
      const target = record.target?.nodeType === 1 ? record.target : record.target?.parentElement;
      return !target?.closest?.(SKIP_MUTATION_SELECTOR);
    }
    function syncObserver() {
      if (!observer) return;
      if (destroyed || !isDesktop() || preset.applied && character.applied) {
        observer.disconnect();
        observedTargets = [];
        return;
      }
      const needPreset = !preset.applied;
      const needCharacter = !character.applied;
      const leftPanel = needPreset ? document.getElementById("left-nav-panel") : null;
      const rightPanel = needCharacter ? document.getElementById("right-nav-panel") : null;
      const nextTargets = needPreset && !leftPanel || needCharacter && !rightPanel ? [document.body] : [leftPanel, rightPanel].filter(Boolean);
      if (nextTargets.length === observedTargets.length && nextTargets.every((target, index) => target === observedTargets[index] && target?.isConnected)) {
        return;
      }
      observer.disconnect();
      observedTargets = nextTargets;
      for (const target of nextTargets) {
        if (target) observer.observe(target, { childList: true, subtree: true });
      }
    }
    function applyNow() {
      if (destroyed || !isDesktop()) return false;
      const presetResult = applyPresetWorkspace();
      const characterResult = applyCharacterWorkspace();
      syncObserver();
      return presetResult || characterResult;
    }
    function cancelScheduled() {
      if (!frame) return;
      if (typeof window.cancelAnimationFrame === "function") window.cancelAnimationFrame(frame);
      frame = 0;
    }
    function scheduleApply() {
      if (destroyed || frame || !isDesktop()) return;
      const run = () => {
        frame = 0;
        if (destroyed || !isDesktop()) return;
        applyPresetWorkspace();
        applyCharacterWorkspace();
        syncObserver();
      };
      if (typeof window.requestAnimationFrame === "function") frame = window.requestAnimationFrame(run);
      else Promise.resolve().then(run);
    }
    function onViewportChange() {
      if (isDesktop()) {
        syncObserver();
        syncObserver();
        scheduleApply();
      } else {
        cancelScheduled();
        restorePresetWorkspace();
        restoreCharacterWorkspace();
        syncObserver();
      }
    }
    if (typeof window.MutationObserver === "function") {
      observer = new window.MutationObserver((records) => {
        if (!isDesktop()) return;
        if (observedTargets.some((target) => !target?.isConnected)) syncObserver();
        if (records.some(isWorkspaceMutationRelevant)) scheduleApply();
      });
    }
    if (media?.addEventListener) media.addEventListener("change", onViewportChange);
    else if (media?.addListener) media.addListener(onViewportChange);
    signal.addEventListener("abort", dispose, { once: true });
    function dispose() {
      if (destroyed) return false;
      destroyed = true;
      cancelScheduled();
      observer?.disconnect();
      if (media?.removeEventListener) media.removeEventListener("change", onViewportChange);
      else if (media?.removeListener) media.removeListener(onViewportChange);
      restorePresetWorkspace();
      restoreCharacterWorkspace();
      style.remove();
      return true;
    }
    syncObserver();
    scheduleApply();
    return Object.freeze({
      api: Object.freeze({ applyNow, getStatus: () => Object.freeze({
        presetApplied: preset.applied,
        characterApplied: character.applied,
        desktop: isDesktop()
      }) }),
      dispose
    });
  }

  // runtime/features/host-workspaces/entry.js
  var definition = Object.freeze({
    id: "host.workspaces",
    name: "\u9152\u9986\u684C\u9762\u5DE5\u4F5C\u533A",
    version: "1.0.4",
    apiVersion: 3,
    settingsSchemaVersion: 1,
    enabledByDefault: true,
    permissions: ["service:host"],
    init: createHostWorkspacesModule
  });
  return __toCommonJS(entry_exports);
})();

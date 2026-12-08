/**
 * Browser half of the prompt-palette bundle.
 *
 * Two slot entries share one module-level store:
 *   - `conversation.input.left` renders the compact trigger inside the composer
 *     tool row and is the only place that owns this Session's `inputActions`,
 *     the sanctioned way to write into the draft.
 *   - `shell.overlay` renders the palette itself in the frame-wide floating
 *     layer, above every column and outside their scroll containers.
 *
 * There is no bundled catalog. The market asks the Host half
 * (`POST /prompt-palette/search`) to search the open web for prompts around
 * this conversation's current work, and every returned item keeps the URL it
 * came from. The personal collection stays in this browser's local storage.
 */
window.__ModuleLoader__.load({
  id: 'prompt-palette',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    /* ------------------------------------------------------------------ */
    /* Text                                                               */
    /* ------------------------------------------------------------------ */

    const TEXT = {
      zh: {
        triggerLabel: '提示词',
        panelTitle: '提示词速递',
        close: '关闭',
        tabMarket: '市场',
        tabMine: '我的',
        tabStats: '统计',
        marketEmpty: '还没有精选内容。\n采集交给自动化任务：新建一个任务，让它联网找好提示词并调用 prompt_palette_ingest 存入，这里就会显示。',
        filterMarket: '过滤精选…',
        noMatch: '没有匹配的条目。',
        statsUse: '使用次数',
        statsTop: '最常用',
        useTimes: '{n} 次',
        statsNote: '插入后发送才计数 · 复制直接计一次',
        reviewPrefix: '点评 ·',
        relevancePrefix: '对你 ·',
        curatedLabel: '精选',
        curatedUpdated: '自动化任务更新于 {t}',
        liveLabel: '本次搜索',
        statsEmpty: '还没有使用记录。',
        statsRecent: '近 14 天',
        statsTotal: '累计',
        statOpen: '打开',
        statSearch: '联网搜索',
        statInsert: '插入',
        statCopy: '复制',
        statKeep: '收藏',
        statRemove: '删除',
        statIngest: '精选入库',
        searchMarket: '回车按关键词上网找；留空就用当前对话开头那句',
        searchMine: '搜索我的提示词…',
        searching: '正在按当前对话联网找…（一次搜索 + 抓几个页面，通常 20–40 秒）',
        found: '找到 {n} 条 · {k} 个来源 · {ms} 秒',
        cached: '（10 分钟内的缓存）',
        noItems: '这次没抽到能直接用的指令。换个关键词，或者点开来源自己挑。',
        sourcePrefix: '来源',
        sourcesLabel: '来源',
        openSource: '打开原页',
        workLine: '线索：{text}',
        noSession: '先开始一个会话，我才知道你在忙什么。',
        offline: '连不上 Host 半边：插件刚改过的话，重启 Harness 再试一次。',
        retry: '重试',
        emptyMine: '还没有自己的提示词。点「新建」，或从市场里收一条。',
        create: '新建',
        save: '保存',
        cancel: '取消',
        copy: '复制',
        copied: '已复制',
        copyFailed: '复制失败，请手动选中复制',
        keep: '收进我的',
        ban: '淘汰',
        banHint: '不感兴趣，以后不再推荐这条',
        banned: '已淘汰「{t}」，不会再出现',
        unban: '撤销',
        unbanned: '已恢复',
        restore: '恢复',
        banList: '已淘汰（{n}）',
        adapt: '改编',
        adaptHint: '以此为基础改成你自己的版本，保留来源血缘',
        adaptedFrom: '由市场条目改编而来',
        fillInsert: '填空后插入',
        updatedAgo: '{t}更新',
        refresh: '重新获取市场数据',
        saved: '已收进「我的」',
        edit: '编辑',
        remove: '删除',
        removed: '已删除',
        titlePlaceholder: '比如：去 AI 味改写',
        tagsPlaceholder: '标签：逗号分隔，可选（如 编程, 调试）',
        tagFilterHint: '点按筛选',
        newBadge: '新',
        publishedPrefix: '发布',
        filterStats: '过滤榜单…',
        statsToday: '今日',
        fieldTitle: '标题',
        fieldText: '内容',
        fieldTags: '标签',
        fieldOptional: '可选',
        fieldTagsHint: '逗号分隔',
        textPlaceholder: '写在这里。用 {大括号} 标出之后要替换的内容。',
        footerHint: '插入到光标处，不会覆盖已输入的内容',
        busy: '输入框现在不可用（正在发送或等待确认），稍后再试。',
        insertFailed: '没插进去：先点一下输入框让光标回来，再试一次。',
      },
      en: {
        triggerLabel: 'Prompts',
        panelTitle: 'Prompt Palette',
        close: 'Close',
        tabMarket: 'Market',
        tabMine: 'Mine',
        tabStats: 'Stats',
        marketEmpty: 'No curated prompts yet.\nCollection belongs to an automation task: create one that searches the web for good prompts and calls prompt_palette_ingest — they will show up here.',
        filterMarket: 'Filter curated…',
        noMatch: 'No matches.',
        statsUse: 'Times used',
        statsTop: 'Most used',
        useTimes: '{n}×',
        statsNote: 'Sent messages count · a copy counts right away',
        reviewPrefix: 'Why ·',
        relevancePrefix: 'For you ·',
        curatedLabel: 'Curated',
        curatedUpdated: 'automation updated {t}',
        liveLabel: 'This search',
        statsEmpty: 'No usage yet.',
        statsRecent: 'Last 14 days',
        statsTotal: 'Total',
        statOpen: 'Opens',
        statSearch: 'Searches',
        statInsert: 'Inserts',
        statCopy: 'Copies',
        statKeep: 'Saved',
        statRemove: 'Deletes',
        statIngest: 'Curated in',
        searchMarket: 'Enter searches the web; leave empty to use this conversation',
        searchMine: 'Search my prompts…',
        searching: 'Searching the web from this conversation… (one search plus a few page fetches, usually 20–40s)',
        found: '{n} snippets · {k} sources · {ms}s',
        cached: ' (cached for 10 minutes)',
        noItems: 'No directly usable instruction this time. Try another keyword, or open a source and pick yourself.',
        sourcePrefix: 'source',
        sourcesLabel: 'Sources',
        openSource: 'Open page',
        workLine: 'Clue: {text}',
        noSession: 'Start a conversation first so I know what you are working on.',
        offline: 'Cannot reach the Host half. If you just changed the plugin, restart Harness.',
        retry: 'Retry',
        emptyMine: 'Nothing here yet. Create one, or save a snippet from the market.',
        create: 'New',
        save: 'Save',
        cancel: 'Cancel',
        copy: 'Copy',
        copied: 'Copied',
        copyFailed: 'Copy failed — select the text and copy manually',
        keep: 'Save to mine',
        ban: 'Skip',
        banHint: 'Not interested — never recommend this again',
        banned: 'Removed “{t}” for good',
        unban: 'Undo',
        unbanned: 'Restored',
        restore: 'Restore',
        banList: 'Skipped ({n})',
        adapt: 'Remix',
        adaptHint: 'Make your own version, keeping its origin',
        adaptedFrom: 'Remixed from a market prompt',
        fillInsert: 'Fill & insert',
        updatedAgo: 'updated {t}',
        refresh: 'Refetch market data',
        saved: 'Saved to your collection',
        edit: 'Edit',
        remove: 'Delete',
        removed: 'Deleted',
        titlePlaceholder: 'e.g. Remove the AI tone',
        tagsPlaceholder: 'Tags: comma separated, optional',
        tagFilterHint: 'Click to filter',
        newBadge: 'NEW',
        publishedPrefix: 'pub.',
        filterStats: 'Filter leaderboard…',
        statsToday: 'Today',
        fieldTitle: 'Title',
        fieldText: 'Content',
        fieldTags: 'Tags',
        fieldOptional: 'optional',
        fieldTagsHint: 'comma separated',
        textPlaceholder: 'Write the prompt here. Mark placeholders with {braces}.',
        footerHint: 'Inserts at the caret without replacing what you typed',
        busy: 'The composer is unavailable right now (sending or awaiting an answer).',
        insertFailed: 'Not inserted — click the composer once so the caret returns, then retry.',
      },
    };

    function translate(lang, key, params) {
      const dict = TEXT[lang] || TEXT.zh;
      let value = dict[key] !== undefined ? dict[key] : TEXT.zh[key];
      if (value === undefined) return key;
      if (params) {
        for (const name of Object.keys(params)) value = value.split('{' + name + '}').join(String(params[name]));
      }
      return value;
    }

    /* ------------------------------------------------------------------ */
    /* Personal collection (this browser only)                            */
    /* ------------------------------------------------------------------ */

    const MINE_KEY = 'dsh.prompt-palette.mine.v1';

    function loadMine() {
      try {
        const raw = window.localStorage.getItem(MINE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
          .filter((item) => item && typeof item.text === 'string' && item.text.trim() !== '')
          .map((item) => ({
            id: typeof item.id === 'string' ? item.id : newId(),
            title: typeof item.title === 'string' && item.title.trim() !== '' ? item.title : item.text.slice(0, 24),
            text: item.text,
            url: typeof item.url === 'string' ? item.url : '',
            host: typeof item.host === 'string' ? item.host : '',
            origin: item.origin && typeof item.origin === 'object' ? item.origin : null,
          }));
      } catch (error) {
        console.error('[prompt-palette] could not read the local collection', error);
        return [];
      }
    }

    function saveMine(list) {
      try {
        window.localStorage.setItem(MINE_KEY, JSON.stringify(list));
        // The host copy is the source of truth: browsers come and go, mine.json stays.
        fetch('/prompt-palette/mine', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ items: list }),
        }).catch(() => {});
      } catch (error) {
        console.error('[prompt-palette] could not save the local collection', error);
      }
    }

    function newId() {
      return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    /* ------------------------------------------------------------------ */
    /* Store                                                              */
    /* ------------------------------------------------------------------ */

    function createStore(initial) {
      let value = initial;
      const listeners = new Set();
      return {
        get() {
          return value;
        },
        set(patch) {
          let changed = false;
          for (const key of Object.keys(patch)) {
            if (patch[key] !== value[key]) {
              changed = true;
              break;
            }
          }
          if (!changed) return;
          value = Object.assign({}, value, patch);
          for (const listener of Array.from(listeners)) listener();
        },
        subscribe(listener) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }

    const store = createStore({
      open: false,
      tab: 'mine',
      query: '',
      anchor: null,
      actions: null,
      sessionId: null,
      mine: [],
      lang: 'zh',
      notice: '',
      lastBan: null,
      fill: null,
      curated: { items: [], updatedAt: '', note: '', bans: [] },
      stats: { status: 'idle', data: null },
    });

    /** `useSyncExternalStore` on React 18+, a force-update loop on anything older. */
    const useStore = typeof React.useSyncExternalStore === 'function'
      ? function useStore() {
          return React.useSyncExternalStore(store.subscribe, store.get);
        }
      : function useStore() {
          const [, force] = React.useState(0);
          React.useEffect(() => store.subscribe(() => force((value) => value + 1)), []);
          return store.get();
        };

    function close() {
      store.set({ open: false });
    }

    /** {{变量}} placeholders turn one snippet into many. */
    function parseVars(text) {
      const names = [];
      const re = /\{\{\s*([^{}]{1,20}?)\s*\}\}/g;
      let match;
      while ((match = re.exec(String(text || ''))) && names.length < 6) {
        if (names.indexOf(match[1]) === -1) names.push(match[1]);
      }
      return names;
    }

    function insert(item) {
      const vars = parseVars(item.text);
      if (vars.length) {
        store.set({ fill: { item, names: vars, values: {} } });
        return;
      }
      doInsert(item, item.text);
    }

    function doInsert(item, text) {
      const { actions, lang } = store.get();
      if (!actions) {
        setNotice(translate(lang, 'busy'));
        return;
      }
      let inserted = false;
      try {
        if (typeof actions.captureInsertion === 'function' && typeof actions.insertText === 'function') {
          const span = actions.captureInsertion();
          inserted = actions.insertText(text, span) === true;
        }
      } catch (error) {
        console.error('[prompt-palette] insert failed', error);
      }
      if (inserted) {
        recordInsert(item);
        store.set({ open: false });
      } else {
        setNotice(translate(lang, 'insertFailed'));
      }
    }

    function copyItem(item) {
      const { lang } = store.get();
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(item.text).then(
            () => {
              recordCopy(item);
              setNotice(translate(lang, 'copied'));
            },
            () => setNotice(translate(lang, 'copyFailed')),
          );
          return;
        }
      } catch (error) {
        console.error('[prompt-palette] clipboard failed', error);
      }
      setNotice(translate(lang, 'copyFailed'));
    }

    let noticeTimer = 0;
    function setNotice(text) {
      store.set({ notice: text });
      if (noticeTimer) window.clearTimeout(noticeTimer);
      noticeTimer = window.setTimeout(() => {
        noticeTimer = 0;
        if (store.get().notice === text) store.set({ notice: '' });
      }, 2200);
    }

    /** User vetoes a market prompt: drop it now, host remembers the ban. */
    function banItem(item) {
      const current = store.get();
      postEvent({ type: 'ban', text: item.text, title: item.title || '' });
      const bans = [...(current.curated.bans || []), { key: item.text.slice(0, 48), title: item.title || '', text: item.text.slice(0, 300), at: new Date().toISOString() }];
      store.set({
        curated: Object.assign({}, current.curated, { items: current.curated.items.filter((entry) => entry.text !== item.text), bans }),
        lastBan: item,
        notice: translate(current.lang, 'banned', { t: item.title || item.text.slice(0, 12) }),
      });
    }

    /** Restore from the 已淘汰 list (stats tab). */
    function restoreBan(ban) {
      const current = store.get();
      postEvent({ type: 'unban', item: { title: ban.title, text: ban.text } });
      store.set({
        curated: Object.assign({}, current.curated, {
          bans: (current.curated.bans || []).filter((entry) => entry.key !== ban.key),
          items: current.curated.items.some((entry) => entry.text === ban.text)
            ? current.curated.items
            : [{ title: ban.title, text: ban.text, url: '', host: '', tags: [], topic: '' }, ...current.curated.items],
        }),
        notice: translate(current.lang, 'unbanned'),
      });
    }

    function undoBan() {
      const item = store.get().lastBan;
      if (!item) return;
      postEvent({ type: 'unban', item });
      const current = store.get();
      store.set({
        curated: Object.assign({}, current.curated, { items: [item, ...current.curated.items] }),
        lastBan: null,
        notice: translate(current.lang, 'unbanned'),
      });
    }

    function keep(item) {
      const { mine, lang } = store.get();
      if (mine.some((entry) => entry.text === item.text)) {
        setNotice(translate(lang, 'saved'));
        return;
      }
      const next = [
        {
          id: newId(),
          title: item.title || item.text.slice(0, 24),
          text: item.text,
          url: item.url || '',
          host: item.host || '',
          tags: Array.isArray(item.tags) && item.tags.length ? item.tags.slice(0, 6) : item.topic ? [item.topic] : [],
        },
        ...mine,
      ];
      saveMine(next);
      store.set({ mine: next });
      setNotice(translate(lang, 'saved'));
    }

    function removeMine(id) {
      const { mine, lang } = store.get();
      const next = mine.filter((entry) => entry.id !== id);
      saveMine(next);
      store.set({ mine: next });
      setNotice(translate(lang, 'removed'));
    }

    function parseTags(raw) {
      const seen = new Set();
      return String(raw || '')
        .split(/[,，、\s]+/)
        .map((tag) => tag.trim())
        .filter((tag) => {
          if (!tag || seen.has(tag)) return false;
          seen.add(tag);
          return true;
        })
        .slice(0, 6)
        .map((tag) => tag.slice(0, 12));
    }

    function commitDraft(draft) {
      const { mine } = store.get();
      const title = (draft.title || '').trim() || draft.text.trim().slice(0, 24);
      const tags = parseTags(draft.tags);
      const origin = draft.origin && draft.origin.title ? { title: String(draft.origin.title).slice(0, 60), url: String(draft.origin.url || '').slice(0, 300) } : null;
      const next = draft.id
        ? mine.map((entry) => (entry.id === draft.id ? Object.assign({}, entry, { title, text: draft.text, tags, origin: origin || entry.origin || null }) : entry))
        : [{ id: newId(), title, text: draft.text, url: '', host: '', tags, origin }, ...mine];
      saveMine(next);
      store.set({ mine: next });
    }

    /* ------------------------------------------------------------------ */
    /* Curated store, stats and event reporting                           */
    /* ------------------------------------------------------------------ */

    function postEvent(payload) {
      try {
        fetch('/prompt-palette/event', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch(() => {});
      } catch (error) {
        // telemetry must never break the palette
      }
    }

    /** Insert only counts after the message is really sent (host verifies via the session log). */
    function recordInsert(item) {
      const { sessionId } = store.get();
      postEvent({
        type: sessionId ? 'pending' : 'use',
        sessionId: sessionId || '',
        key: String(item.text || '').slice(0, 48),
        title: String(item.title || item.text || '').slice(0, 60),
      });
    }

    /** Clipboard leaves the app, there is no send to verify: a copy is a use. */
    function recordCopy(item) {
      postEvent({ type: 'copyuse', key: String(item.text || '').slice(0, 48), title: String(item.title || item.text || '').slice(0, 60) });
    }

    async function loadCurated() {
      try {
        const response = await fetch('/prompt-palette/curated');
        const data = await response.json().catch(() => null);
        if (data && data.ok === true && Array.isArray(data.items)) {
          store.set({
            curated: {
              items: data.items,
              updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
              note: typeof data.note === 'string' ? data.note : '',
              bans: Array.isArray(data.bans) ? data.bans : [],
            },
          });
        }
      } catch (error) {
        // the curated section simply stays empty
      }
    }

    async function loadStats() {
      if (store.get().stats.status === 'loading') return;
      store.set({ stats: { status: 'loading', data: null } });
      try {
        const response = await fetch('/prompt-palette/stats');
        const data = await response.json().catch(() => null);
        if (data && data.ok === true) {
          store.set({ stats: { status: 'ready', data } });
          return;
        }
      } catch (error) {
        // fall through to error state
      }
      store.set({ stats: { status: 'error', data: null } });
    }

    /** Host wins; a first run with an empty host migrates the browser's collection up. */
    async function loadMineRemote() {
      try {
        const response = await fetch('/prompt-palette/mine');
        const data = await response.json().catch(() => null);
        if (!data || data.ok !== true || !Array.isArray(data.items)) return;
        const local = store.get().mine;
        if (data.items.length === 0 && local.length > 0) {
          saveMine(local); // migrate localStorage -> host
          return;
        }
        try {
          window.localStorage.setItem(MINE_KEY, JSON.stringify(data.items));
        } catch (error) {}
        store.set({ mine: data.items });
      } catch (error) {
        // keep whatever localStorage had
      }
    }

    function openPalette(patch) {
      loadCurated();
      loadMineRemote();
      store.set(Object.assign({ open: true, query: '', tab: 'mine', notice: '' }, patch || {}));
    }

    /* ------------------------------------------------------------------ */
    /* Styles                                                             */
    /* ------------------------------------------------------------------ */

    const CSS = [
      /* shell */
      '.pp-trigger{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 9px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;cursor:pointer;transition:background .15s,color .15s}',
      '.pp-trigger:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.pp-trigger[data-open=true]{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l1)}',
      '.pp-panel{position:fixed;z-index:2;display:flex;flex-direction:column;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l1);border-radius:16px;box-shadow:0 24px 64px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5;overflow:hidden;touch-action:manipulation}',
      '.pp-head{display:flex;align-items:center;gap:8px;padding:12px 14px 6px}',
      '.pp-title{font-size:13px;font-weight:700;flex:1;letter-spacing:.2px;display:flex;align-items:center;gap:6px;color:var(--dsw-alias-label-primary)}',
      '.pp-title svg{color:var(--dsw-alias-brand-primary)}',
      '.pp-close{border:none;background:transparent;color:var(--dsw-alias-label-secondary);font-size:16px;line-height:1;cursor:pointer;padding:2px 5px;border-radius:6px}',
      '.pp-close:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.pp-create{border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);color:var(--dsw-alias-brand-primary);font:inherit;font-size:11px;font-weight:600;padding:3px 0;width:64px;text-align:center;border-radius:8px;cursor:pointer;flex:none}',
      '[data-hidden=true]{visibility:hidden !important}',
      '.pp-create:hover{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent)}',
      '.pp-updated{font-size:10px;color:var(--dsw-alias-label-secondary);opacity:.8;flex:none;width:78px;text-align:right;overflow:hidden;white-space:nowrap}',
      '.pp-refresh{border:none;background:transparent;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1;cursor:pointer;padding:2px 0;width:26px;text-align:center;border-radius:6px;flex:none;transition:transform .3s}',
      '.pp-refresh:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-brand-primary);transform:rotate(60deg)}',
      /* search: same chrome on every tab, zero layout shift */
      '.pp-searchrow{padding:6px 14px 10px}',
      '.pp-searchwrap{position:relative}',
      '.pp-searchicon{position:absolute;left:10px;top:50%;transform:translateY(-50%);color:var(--dsw-alias-label-secondary);font-size:12px;pointer-events:none}',
      '.pp-input{flex:1;box-sizing:border-box;width:100%;height:34px;padding:0 12px 0 32px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none;transition:border-color .15s, box-shadow .15s}',
      '.pp-input::placeholder{color:color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent)}',
      '.pp-input:focus-visible{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent)}',
      /* segmented tabs */
      '.pp-tabs{display:flex;gap:2px;margin:0 14px 8px;padding:3px;background:var(--dsw-alias-bg-layer-2);border-radius:11px}',
      '.pp-tab{flex:1;border:none;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;padding:5px 9px;border-radius:8px;cursor:pointer;text-align:center;transition:background .12s,color .12s}',
      '.pp-tab:hover{color:var(--dsw-alias-label-primary)}',
      '.pp-tab[data-active=true]{background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font-weight:600;box-shadow:0 1px 4px color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent)}',
      /* cards */
      '.pp-list{flex:1;min-height:0;overflow-y:auto;padding:4px 12px 10px;scrollbar-width:thin;scrollbar-gutter:stable;overscroll-behavior:contain}',
      '.pp-item{padding:10px 12px;margin-bottom:8px;border-radius:12px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);cursor:pointer;transition:border-color .15s, box-shadow .15s;outline:none}',
      '.pp-item:hover{border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, var(--dsw-alias-border-l1))}',
      '.pp-item[data-active=true]{border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-border-l1));box-shadow:0 4px 14px color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent)}',
      '.pp-item:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.pp-item-head{display:flex;align-items:center;gap:6px;min-height:18px}',
      '.pp-item-title{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px;min-width:0}',
      '.pp-score{flex:none;font-size:10px;font-weight:700;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);border-radius:999px;padding:1px 7px;font-variant-numeric:tabular-nums}',
      '.pp-new{flex:none;font-size:9px;font-weight:700;color:#2fbf71;background:color-mix(in srgb, #2fbf71 14%, transparent);border-radius:999px;padding:1px 6px;letter-spacing:.3px}',
      '.pp-spacer{flex:1;min-width:0}',
      '.pp-actions{display:flex;gap:4px;opacity:0;transition:opacity .12s;flex:none}',
      '.pp-item:hover .pp-actions,.pp-item:focus-within .pp-actions{opacity:1}',
      '.pp-mini{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;padding:2px 8px;border-radius:7px;cursor:pointer}',
      '.pp-mini:hover{color:var(--dsw-alias-label-primary);border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, var(--dsw-alias-border-l1))}',
      '.pp-mini-danger:hover{color:#e5534b;border-color:color-mix(in srgb, #e5534b 45%, var(--dsw-alias-border-l1))}',
      '.pp-undo{border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, transparent);background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:10px;font-weight:600;padding:1px 8px;border-radius:999px;cursor:pointer;flex:none}',
      '.pp-undo:hover{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent)}',
      '.pp-item-text{color:var(--dsw-alias-label-secondary);font-size:12px;margin-top:3px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line;word-break:break-word}',
      '.pp-review{font-size:11px;color:var(--dsw-alias-label-secondary);margin-top:6px;padding-left:8px;border-left:2px solid var(--dsw-alias-border-l1)}',
      '.pp-relevance{font-size:11px;color:var(--dsw-alias-brand-primary);margin-top:3px;padding-left:8px;border-left:2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, transparent)}',
      /* meta row: tags left, source right */
      '.pp-meta{display:flex;align-items:center;gap:6px;margin-top:7px}',
      '.pp-tags{display:flex;flex-wrap:wrap;gap:4px;min-width:0}',
      '.pp-tag{border:none;font:inherit;font-size:10px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);border-radius:999px;padding:1px 8px;line-height:16px;flex:none;cursor:pointer;transition:background .12s}',
      '.pp-tag:hover{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, transparent)}',
      '.pp-src{font-size:10px;color:var(--dsw-alias-label-secondary);opacity:.85;white-space:nowrap;flex:none;display:flex;gap:5px;align-items:center}',
      '.pp-link{color:var(--dsw-alias-brand-primary);text-decoration:none;cursor:pointer}',
      '.pp-link:hover{text-decoration:underline}',
      /* stats */
      '.pp-statgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px 12px 4px}',
      '.pp-statcard{background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:12px 14px}',
      '.pp-statnum{font-size:24px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.15}',
      '.pp-statlabel{font-size:10.5px;color:var(--dsw-alias-label-secondary);margin-top:1px}',
      '.pp-section{padding:10px 14px 2px;font-size:10px;font-weight:600;color:var(--dsw-alias-label-secondary);letter-spacing:.5px}',
      '.pp-dayrows{padding:2px 14px 8px;font-size:11px;color:var(--dsw-alias-label-secondary)}',
      '.pp-day{display:flex;gap:10px;padding:6px 0;border-bottom:1px dashed var(--dsw-alias-border-l1);align-items:center}',
      '.pp-dayname{flex:none;width:44px;opacity:.8;font-variant-numeric:tabular-nums}',
      '.pp-usetitle{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);flex:1;min-width:0}',
      '.pp-dayn{font-variant-numeric:tabular-nums;flex:none}',
      '.pp-bar{flex:none;height:4px;border-radius:2px;background:color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, transparent)}',
      '.pp-tagbar{display:flex;gap:4px;padding:0 14px 8px;min-height:26px;box-sizing:content-box;overflow-x:auto;scrollbar-width:none;flex:none}',
      '.pp-tagbar:empty{min-height:26px}',
      '.pp-tagbar::-webkit-scrollbar{display:none}',
      '.pp-tagbar .pp-tag{flex:none}',
      '.pp-tag[data-active=true]{background:color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, transparent);font-weight:700}',
      /* empty + footer */
      '.pp-empty{padding:30px 18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:12px;white-space:pre-line}',
      '.pp-list>.pp-empty{height:100%;padding:0 18px}',
      '.pp-empty-icon{font-size:20px;opacity:.45;color:var(--dsw-alias-brand-primary)}',
      '.pp-empty-cta{margin-top:2px}',
      '.pp-foot{display:flex;align-items:center;gap:6px;padding:8px 14px;border-top:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);font-size:10.5px}',
      '.pp-foot-text{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}',
      '.pp-kbd{border:1px solid var(--dsw-alias-border-l1);border-radius:4px;padding:0 4px;font-size:9.5px;opacity:.7;flex:none}',
      /* memo form */
      '.pp-form{display:flex;flex-direction:column;gap:10px;padding:12px 14px;overflow-y:auto}',
      '.pp-field{display:flex;flex-direction:column;gap:5px}',
      '.pp-label{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary);letter-spacing:.3px}',
      '.pp-label small{font-weight:400;opacity:.7;margin-left:4px}',
      '.pp-textarea{width:100%;box-sizing:border-box;min-height:150px;resize:vertical;padding:9px 12px;border-radius:10px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:1.6;outline:none}',
      '.pp-textarea:focus-visible{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent)}',
      '.pp-form-actions{display:flex;gap:6px;justify-content:flex-end;margin-top:2px}',
      '.pp-fillitem{font-size:13px;font-weight:600;padding:2px 0 4px}',
      '.pp-origin{font-size:10px;color:var(--dsw-alias-label-secondary);opacity:.85;white-space:nowrap;flex:none}',
      '.pp-primary{border:1px solid var(--dsw-alias-brand-primary);background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font:inherit;font-size:12px;font-weight:600;padding:5px 14px;border-radius:9px;cursor:pointer}',
      '.pp-primary:hover{filter:brightness(1.06)}',
      '.pp-primary:disabled{opacity:.5;cursor:default}',
      '.pp-ghost{border:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;padding:5px 12px;border-radius:9px;cursor:pointer}',
      '.pp-ghost:hover{color:var(--dsw-alias-label-primary)}',
      /* keyboard focus everywhere */
      '.pp-tab:focus-visible,.pp-mini:focus-visible,.pp-tag:focus-visible,.pp-close:focus-visible,.pp-create:focus-visible,.pp-primary:focus-visible,.pp-ghost:focus-visible,.pp-trigger:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '@media (prefers-reduced-motion:reduce){.pp-item,.pp-tab,.pp-input,.pp-actions,.pp-tag,.pp-trigger{transition:none}}',
    ].join('');

    function SparkIcon(size) {
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, style: { display: 'block' } },
        h('path', {
          d: 'M12 3.2l1.9 4.9 4.9 1.9-4.9 1.9L12 16.8l-1.9-4.9L5.2 10l4.9-1.9z',
          fill: 'currentColor',
          opacity: 0.9,
        }),
        h('path', {
          d: 'M17.6 15.2l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z',
          fill: 'currentColor',
          opacity: 0.55,
        }),
      );
    }

    /* ------------------------------------------------------------------ */
    /* Components                                                         */
    /* ------------------------------------------------------------------ */

    /**
     * The panel's width follows the composer card: climb from the trigger to
     * the nearest ancestor that wraps the text field, and use its bounds.
     */
    function findComposerBox(el) {
      let node = el;
      while (node && node !== document.body) {
        if (typeof node.querySelector === 'function' && node.querySelector('textarea, [contenteditable="true"]')) {
          const rect = node.getBoundingClientRect();
          if (rect.width >= 360) return rect;
        }
        node = node.parentElement;
      }
      return el && typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
    }

    function Trigger(props) {
      const view = useStore();
      const ref = React.useRef(null);
      const actions = props && props.inputActions ? props.inputActions : null;
      const sessionId = props && props.sessionId ? props.sessionId : null;

      React.useEffect(() => {
        store.set({ actions: actions || null, sessionId: sessionId || null });
        return () => {
          store.set({ actions: null, sessionId: null, open: false });
        };
      }, [actions, sessionId]);

      const toggle = () => {
        const node = ref.current;
        const rect = node ? findComposerBox(node) : null;
        if (view.open) {
          close();
          return;
        }
        openPalette({
          anchor: rect ? { top: rect.top, left: rect.left, width: rect.width, height: rect.height } : null,
        });
      };

      return h(
        React.Fragment,
        null,
        h('style', null, CSS),
        h(
          'button',
          {
            ref,
            type: 'button',
            className: 'pp-trigger',
            'data-pp-trigger': 'true',
            'data-open': view.open ? 'true' : 'false',
            title: translate(view.lang, 'triggerLabel') + ' · Alt+P',
            'aria-label': translate(view.lang, 'panelTitle'),
            'aria-expanded': view.open ? 'true' : 'false',
            onClick: toggle,
          },
          SparkIcon(14),
          h('span', null, translate(view.lang, 'triggerLabel')),
        ),
      );
    }

    /** "3 天前" style age of a YYYY-MM-DD publication date; '' when unknown. */
    function publishAge(iso, lang) {
      const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
      if (!match) return '';
      const then = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
      if (!isFinite(then)) return '';
      const days = Math.floor((Date.now() - then) / 86400000);
      if (days <= 0) return lang === 'zh' ? '今天' : 'today';
      if (days === 1) return lang === 'zh' ? '昨天' : 'yesterday';
      if (days < 31) return lang === 'zh' ? days + ' 天前' : days + 'd ago';
      return lang === 'zh' ? Number(match[2]) + '月' + Number(match[3]) + '日' : iso.slice(0, 10);
    }

    /** "5 分钟前" style age of a full ISO timestamp; '' when unknown. */
    function relTime(iso, lang) {
      const then = Date.parse(String(iso || ''));
      if (!isFinite(then)) return '';
      const mins = Math.floor((Date.now() - then) / 60000);
      if (mins < 1) return lang === 'zh' ? '刚刚' : 'just now';
      if (mins < 60) return lang === 'zh' ? mins + ' 分钟前' : mins + 'm ago';
      const hours = Math.floor(mins / 60);
      if (hours < 24) return lang === 'zh' ? hours + ' 小时前' : hours + 'h ago';
      return publishAge(iso, lang);
    }

    function isFresh(iso) {
      const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
      if (!match) return false;
      const then = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
      return isFinite(then) && Date.now() - then < 7 * 86400000;
    }

    /** Same identity rule as the host dedupe: first 48 chars, whitespace-insensitive. */
    function keyOf(text) {
      return String(text || '').replace(/\s+/g, '').slice(0, 48);
    }

    function matches(item, query) {
      if (!query) return true;
      const needle = query.trim().toLowerCase();
      if (!needle) return true;
      const haystack = (
        item.title + ' ' + item.text + ' ' + (item.host || '') + ' ' + (item.topic || '') + ' ' + (Array.isArray(item.tags) ? item.tags.join(' ') : '')
      ).toLowerCase();
      return haystack.indexOf(needle) !== -1;
    }

    function Panel() {
      const view = useStore();
      const [active, setActive] = React.useState(0);
      const [draft, setDraft] = React.useState(null);
      const searchRef = React.useRef(null);
      const listRef = React.useRef(null);
      const panelRef = React.useRef(null);
      const lang = view.lang;
      const isMarket = view.tab === 'market';
      const isStats = view.tab === 'stats';

      /** Market hides what you already own: 收进我的 = 从市场退出. */
      const mineKeys = React.useMemo(() => {
        const set = new Set();
        for (const entry of view.mine) set.add(keyOf(entry.text));
        return set;
      }, [view.mine]);

      const items = React.useMemo(() => {
        if (isMarket) return view.curated.items.filter((item) => !mineKeys.has(keyOf(item.text))).filter((item) => matches(item, view.query));
        return view.mine.filter((item) => matches(item, view.query));
      }, [isMarket, view.curated.items, view.mine, view.query, mineKeys]);

      /** Frequent scenario tags of the current tab, for one-tap filtering. */
      const topTags = React.useMemo(() => {
        if (isStats) return [];
        const source = isMarket ? view.curated.items.filter((item) => !mineKeys.has(keyOf(item.text))) : view.mine;
        const counts = new Map();
        for (const item of source) {
          const tags = Array.isArray(item.tags) && item.tags.length ? item.tags : item.topic ? [item.topic] : [];
          for (const tag of tags) counts.set(tag, (counts.get(tag) || 0) + 1);
        }
        return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map((entry) => entry[0]);
      }, [isStats, isMarket, view.curated.items, view.mine, mineKeys]);

      React.useEffect(() => {
        setActive(0);
      }, [view.tab, view.query, view.curated.items]);

      React.useEffect(() => {
        if (!view.open) return undefined;
        const timer = window.setTimeout(() => {
          if (searchRef.current) searchRef.current.focus();
        }, 0);
        return () => window.clearTimeout(timer);
      }, [view.open]);

      React.useEffect(() => {
        if (!view.open || view.tab !== 'stats') return;
        loadStats();
      }, [view.open, view.tab]);

      React.useEffect(() => {
        if (!view.open) return undefined;
        const onMouseDown = (event) => {
          const target = event.target;
          if (panelRef.current && target && panelRef.current.contains(target)) return;
          if (target && typeof target.closest === 'function' && target.closest('[data-pp-trigger]')) return;
          close();
        };
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            close();
          }
        };
        document.addEventListener('mousedown', onMouseDown, true);
        document.addEventListener('keydown', onKeyDown, true);
        return () => {
          document.removeEventListener('mousedown', onMouseDown, true);
          document.removeEventListener('keydown', onKeyDown, true);
        };
      }, [view.open]);

      React.useEffect(() => {
        if (!view.open || !listRef.current) return;
        const node = listRef.current.querySelector('.pp-item[data-active="true"]');
        if (node && typeof node.scrollIntoView === 'function') node.scrollIntoView({ block: 'nearest' });
      }, [active, view.open, items.length]);

      if (!view.open) return null;

      const viewportWidth = window.innerWidth || 800;
      const viewportHeight = window.innerHeight || 800;
      const anchor = view.anchor;
      // The panel is a fixed-size extension of the composer: same width, same
      // left edge, straight above it; it never resizes with its content.
      const width = anchor ? Math.min(anchor.width, viewportWidth - 24) : Math.min(600, viewportWidth - 24);
      const bottom = anchor ? Math.max(12, viewportHeight - anchor.top + 10) : 220;
      const height = Math.min(520, Math.max(320, viewportHeight - bottom - 12));
      const left = anchor
        ? Math.min(Math.max(12, anchor.left), Math.max(12, viewportWidth - width - 12))
        : Math.max(12, (viewportWidth - width) / 2);

      const stop = (fn) => (event) => {
        event.stopPropagation();
        event.preventDefault();
        fn();
      };

      const onSearchKeyDown = (event) => {
        if (draft || fill) return;
        if (isStats) {
          if (event.key === 'Escape') {
            event.preventDefault();
            close();
          }
          return;
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setActive((index) => Math.min(index + 1, Math.max(items.length - 1, 0)));
        } else if (event.key === 'ArrowUp') {
          event.preventDefault();
          setActive((index) => Math.max(index - 1, 0));
        } else if (event.key === 'Enter') {
          event.preventDefault();
          const item = items[active];
          if (item) insert(item);
        } else if (event.key === 'Escape') {
          event.preventDefault();
          close();
        }
      };

      /** Bottom row of a card: tag chips on the left, source on the right. */
      const metaRow = (item) => {
        const tags = Array.isArray(item.tags) && item.tags.length ? item.tags : item.topic ? [item.topic] : [];
        const hasSource = Boolean(item.host || item.url);
        const hasOrigin = Boolean(item.origin && item.origin.title);
        if (!tags.length && !hasSource && !hasOrigin) return null;
        return h(
          'div',
          { className: 'pp-meta' },
          tags.length
            ? h(
                'span',
                { className: 'pp-tags' },
                tags.map((tag) =>
                  h(
                    'button',
                    {
                      key: tag,
                      type: 'button',
                      className: 'pp-tag',
                      title: translate(lang, 'tagFilterHint'),
                      onClick: (event) => {
                        event.stopPropagation();
                        store.set({ query: tag });
                      },
                    },
                    tag,
                  ),
                ),
              )
            : null,
          hasOrigin
            ? h(
                'span',
                { className: 'pp-origin', title: translate(lang, 'adaptedFrom') },
                '改自 ',
                item.origin.url
                  ? h('a', { className: 'pp-link', href: item.origin.url, target: '_blank', rel: 'noreferrer', onClick: (e) => e.stopPropagation() }, item.origin.title)
                  : item.origin.title,
              )
            : null,
          h('span', { className: 'pp-spacer' }),
          hasSource
            ? h(
                'span',
                { className: 'pp-src' },
                h('span', null, item.host || '—'),
                item.publishedAt ? h('span', null, '· ' + publishAge(item.publishedAt, lang)) : null,
                item.url
                  ? h(
                      'a',
                      {
                        className: 'pp-link',
                        href: item.url,
                        target: '_blank',
                        rel: 'noreferrer',
                        title: item.url,
                        onClick: (event) => event.stopPropagation(),
                      },
                      translate(lang, 'openSource'),
                    )
                  : null,
              )
            : null,
        );
      };

      const rowProps = (item, index) => ({
        className: 'pp-item',
        'data-active': index === active ? 'true' : 'false',
        role: 'button',
        tabIndex: 0,
        onMouseEnter: () => setActive(index),
        onClick: () => insert(item),
        onKeyDown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            insert(item);
          }
        },
      });

      const marketRow = (item, index) =>
        h(
          'div',
          Object.assign({ key: item.id || item.url + ':' + index }, rowProps(item, index)),
          h(
            'div',
            { className: 'pp-item-head' },
            h('span', { className: 'pp-item-title' }, item.title || item.host || translate(lang, 'sourcePrefix')),
            typeof item.score === 'number' ? h('span', { className: 'pp-score' }, item.score.toFixed(1)) : null,
            isFresh(item.publishedAt) ? h('span', { className: 'pp-new' }, translate(lang, 'newBadge')) : null,
            h('span', { className: 'pp-spacer' }),
            h(
              'span',
              { className: 'pp-actions' },
              h('button', { type: 'button', className: 'pp-mini', onClick: stop(() => copyItem(item)) }, translate(lang, 'copy')),
              h('button', { type: 'button', className: 'pp-mini', onClick: stop(() => keep(item)) }, translate(lang, 'keep')),
              h(
                'button',
                {
                  type: 'button',
                  className: 'pp-mini',
                  title: translate(lang, 'adaptHint'),
                  onClick: stop(() =>
                    setDraft({
                      id: '',
                      title: item.title || '',
                      text: item.text,
                      tags: (item.tags || []).join(', '),
                      origin: { title: item.title || '', url: item.url || '' },
                    }),
                  ),
                },
                translate(lang, 'adapt'),
              ),
              h(
                'button',
                { type: 'button', className: 'pp-mini pp-mini-danger', title: translate(lang, 'banHint'), onClick: stop(() => banItem(item)) },
                translate(lang, 'ban'),
              ),
            ),
          ),
          h('div', { className: 'pp-item-text' }, item.text),
          item.review ? h('div', { className: 'pp-review' }, translate(lang, 'reviewPrefix') + ' ' + item.review) : null,
          item.relevance ? h('div', { className: 'pp-relevance' }, translate(lang, 'relevancePrefix') + ' ' + item.relevance) : null,
          metaRow(item),
        );

      const mineRow = (item, index) =>
        h(
          'div',
          Object.assign({ key: item.id }, rowProps(item, index)),
          h(
            'div',
            { className: 'pp-item-head' },
            h('span', { className: 'pp-item-title' }, item.title),
            h('span', { className: 'pp-spacer' }),
            h(
              'span',
              { className: 'pp-actions' },
              h('button', { type: 'button', className: 'pp-mini', onClick: stop(() => copyItem(item)) }, translate(lang, 'copy')),
              h(
                'button',
                {
                  type: 'button',
                  className: 'pp-mini',
                  onClick: stop(() => setDraft({ id: item.id, title: item.title, text: item.text, tags: (item.tags || []).join(', ') })),
                },
                translate(lang, 'edit'),
              ),
              h('button', { type: 'button', className: 'pp-mini', onClick: stop(() => removeMine(item.id)) }, translate(lang, 'remove')),
            ),
          ),
          h('div', { className: 'pp-item-text' }, item.text),
          metaRow(item),
        );

      const fill = view.fill;
      const setFillValue = (name, value) => {
        if (!fill) return;
        store.set({ fill: Object.assign({}, fill, { values: Object.assign({}, fill.values, { [name]: value }) }) });
      };
      const submitFill = () => {
        if (!fill) return;
        let text = fill.item.text;
        for (const name of fill.names) {
          const value = String(fill.values[name] || '');
          text = text.split('{{' + name + '}}').join(value);
          text = text.replace(new RegExp('\\{\\{\\s*' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\}\\}', 'g'), value);
        }
        store.set({ fill: null });
        doInsert(fill.item, text);
      };
      const renderFill = () =>
        h(
          'div',
          { className: 'pp-form' },
          h('div', { className: 'pp-fillitem' }, fill.item.title || fill.item.text.slice(0, 24)),
          fill.names.map((name, index) =>
            h('input', {
              key: name,
              className: 'pp-input',
              style: { paddingLeft: '12px' },
              placeholder: name,
              value: fill.values[name] || '',
              autoFocus: index === 0,
              onChange: (event) => setFillValue(name, event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  submitFill();
                }
              },
            }),
          ),
          h(
            'div',
            { className: 'pp-form-actions' },
            h('button', { type: 'button', className: 'pp-ghost', onClick: () => store.set({ fill: null }) }, translate(lang, 'cancel')),
            h('button', { type: 'button', className: 'pp-primary', onClick: submitFill }, translate(lang, 'fillInsert')),
          ),
        );

      const field = (label, hint, control) =>
        h(
          'div',
          { className: 'pp-field' },
          h('span', { className: 'pp-label' }, label, hint ? h('small', null, hint) : null),
          control,
        );

      const renderForm = () =>
        h(
          'div',
          { className: 'pp-form' },
          field(
            translate(lang, 'fieldTitle'),
            translate(lang, 'fieldOptional'),
            h('input', {
              className: 'pp-input',
              style: { paddingLeft: '12px' },
              placeholder: translate(lang, 'titlePlaceholder'),
              value: draft.title,
              onChange: (event) => setDraft(Object.assign({}, draft, { title: event.target.value })),
            }),
          ),
          field(
            translate(lang, 'fieldText'),
            '',
            h('textarea', {
              className: 'pp-textarea',
              placeholder: translate(lang, 'textPlaceholder'),
              value: draft.text,
              onChange: (event) => setDraft(Object.assign({}, draft, { text: event.target.value })),
            }),
          ),
          field(
            translate(lang, 'fieldTags'),
            translate(lang, 'fieldTagsHint'),
            h('input', {
              className: 'pp-input',
              style: { paddingLeft: '12px' },
              placeholder: translate(lang, 'tagsPlaceholder'),
              value: draft.tags || '',
              onChange: (event) => setDraft(Object.assign({}, draft, { tags: event.target.value })),
            }),
          ),
          h(
            'div',
            { className: 'pp-form-actions' },
            h('button', { type: 'button', className: 'pp-ghost', onClick: () => setDraft(null) }, translate(lang, 'cancel')),
            h(
              'button',
              {
                type: 'button',
                className: 'pp-primary',
                disabled: !draft.text || !draft.text.trim(),
                onClick: () => {
                  commitDraft(draft);
                  setDraft(null);
                },
              },
              translate(lang, 'save'),
            ),
          ),
        );

      const bar = (count, max) =>
        h('span', { className: 'pp-bar', style: { width: Math.max(10, Math.round((count / Math.max(max, 1)) * 140)) + 'px' } });

      const renderStats = () => {
        const stats = view.stats;
        if (stats.status === 'loading' || stats.status === 'idle') return h('div', { className: 'pp-empty' }, '…');
        if (stats.status === 'error' || !stats.data) return h('div', { className: 'pp-empty' }, translate(lang, 'offline'));
        const data = stats.data;
        const needle = view.query.trim().toLowerCase();
        const prompts = (Array.isArray(data.prompts) ? data.prompts : []).filter(
          (entry) => !needle || String(entry.title || entry.key).toLowerCase().indexOf(needle) !== -1,
        );
        const today = new Date();
        const todayKey = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
        const todayUse = ((Array.isArray(data.days) ? data.days : []).find((day) => day.day === todayKey) || {}).use || 0;
        if (!data.totalUse && !prompts.length) return h('div', { className: 'pp-empty' }, translate(lang, 'statsEmpty'));
        const statCard = (num, label) =>
          h('div', { key: label, className: 'pp-statcard' }, h('div', { className: 'pp-statnum' }, String(num)), h('div', { className: 'pp-statlabel' }, label));
        return h(
          'div',
          { className: 'pp-stats' },
          h('div', { className: 'pp-statgrid' }, statCard(data.totalUse || 0, translate(lang, 'statsUse')), statCard(todayUse, translate(lang, 'statsToday'))),
          prompts.length
            ? h(
                'div',
                { className: 'pp-dayrows' },
                h('div', { className: 'pp-section' }, translate(lang, 'statsTop')),
                prompts.map((entry) =>
                  h(
                    'div',
                    { key: entry.key, className: 'pp-day', title: entry.title },
                    h('span', { className: 'pp-usetitle' }, entry.title || entry.key),
                    h('span', { className: 'pp-spacer' }),
                    bar(entry.count, prompts[0].count),
                    h('span', { className: 'pp-dayn' }, translate(lang, 'useTimes', { n: entry.count })),
                  ),
                ),
              )
            : null,
          (data.days || []).some((day) => day.use)
            ? h(
                'div',
                { className: 'pp-dayrows' },
                h('div', { className: 'pp-section' }, translate(lang, 'statsRecent')),
                (data.days || [])
                  .filter((day) => day.use)
                  .map((day) =>
                    h(
                      'div',
                      { key: day.day, className: 'pp-day' },
                      h('span', { className: 'pp-dayname' }, day.day.slice(5)),
                      bar(day.use, Math.max.apply(null, data.days.map((entry) => entry.use || 0))),
                      h('span', { className: 'pp-dayn' }, translate(lang, 'useTimes', { n: day.use })),
                    ),
                  ),
              )
            : null,
          (view.curated.bans || []).filter((ban) => ban.title || ban.text).length
            ? h(
                'div',
                { className: 'pp-dayrows' },
                h('div', { className: 'pp-section' }, translate(lang, 'banList', { n: (view.curated.bans || []).filter((ban) => ban.title || ban.text).length })),
                (view.curated.bans || []).filter((ban) => ban.title || ban.text).map((ban) =>
                  h(
                    'div',
                    { key: ban.key, className: 'pp-day', title: ban.text },
                    h('span', { className: 'pp-usetitle' }, ban.title || ban.text.slice(0, 20)),
                    h('span', { className: 'pp-spacer' }),
                    h('button', { type: 'button', className: 'pp-mini', onClick: () => restoreBan(ban) }, translate(lang, 'restore')),
                  ),
                ),
              )
            : null,
        );
      };

      let listContent;
      if (fill) {
        listContent = renderFill();
      } else if (draft) {
        listContent = renderForm();
      } else if (isStats) {
        listContent = renderStats();
      } else if (items.length) {
        listContent = items.map(isMarket ? marketRow : mineRow);
      } else if (isMarket) {
        listContent = h(
          'div',
          { className: 'pp-empty' },
          view.query ? translate(lang, 'noMatch') : translate(lang, 'marketEmpty'),
        );
      } else {
        listContent = h(
          'div',
          { className: 'pp-empty' },
          h('div', { className: 'pp-empty-icon' }, '✦'),
          h('div', null, translate(lang, 'emptyMine')),
          h(
            'button',
            { type: 'button', className: 'pp-primary pp-empty-cta', onClick: () => setDraft({ id: '', title: '', text: '', tags: '' }) },
            translate(lang, 'create'),
          ),
        );
      }

      let footText;
      if (view.notice) footText = view.notice;
      else if (isStats) footText = translate(lang, 'statsNote');
      else if (isMarket) footText = view.curated.note
        ? view.curated.note
        : view.curated.updatedAt
          ? translate(lang, 'curatedLabel') + ' · ' + translate(lang, 'curatedUpdated', { t: view.curated.updatedAt.slice(0, 10) })
          : translate(lang, 'footerHint');
      else footText = translate(lang, 'footerHint');

      return h(
        'div',
        {
          ref: panelRef,
          className: 'pp-panel',
          style: { bottom: bottom + 'px', left: left + 'px', width: width + 'px', height: height + 'px' },
          role: 'dialog',
          'aria-label': translate(lang, 'panelTitle'),
          'data-prompt-palette': 'true',
        },
        h('style', null, CSS),
        h(
          'div',
          { className: 'pp-head' },
          h('span', { className: 'pp-title' }, SparkIcon(13), ' ', translate(lang, 'panelTitle')),
          h(
            'span',
            {
              className: 'pp-updated',
              'data-hidden': !(isMarket && view.curated.updatedAt) ? 'true' : 'false',
              title: view.curated.updatedAt ? view.curated.updatedAt.replace('T', ' ').slice(0, 19) : '',
            },
            view.curated.updatedAt ? translate(lang, 'updatedAgo', { t: relTime(view.curated.updatedAt, lang) }) : '',
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'pp-refresh',
              'data-hidden': isMarket ? 'false' : 'true',
              title: translate(lang, 'refresh'),
              tabIndex: isMarket ? 0 : -1,
              onClick: () => loadCurated(),
            },
            '⟳',
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'pp-create',
              'data-hidden': view.tab === 'mine' ? 'false' : 'true',
              tabIndex: view.tab === 'mine' ? 0 : -1,
              onClick: () => setDraft({ id: '', title: '', text: '', tags: '' }),
            },
            '＋ ' + translate(lang, 'create'),
          ),
          h('button', { type: 'button', className: 'pp-close', onClick: close, 'aria-label': translate(lang, 'close') }, '×'),
        ),
        h(
          'div',
          { className: 'pp-searchrow' },
          h(
            'div',
            { className: 'pp-searchwrap' },
            h('span', { className: 'pp-searchicon', 'aria-hidden': 'true' }, '⌕'),
            h('input', {
              ref: searchRef,
              className: 'pp-input',
              type: 'text',
              value: view.query,
              'aria-label': translate(lang, isMarket ? 'filterMarket' : isStats ? 'filterStats' : 'searchMine'),
              placeholder: translate(lang, isMarket ? 'filterMarket' : isStats ? 'filterStats' : 'searchMine'),
              onChange: (event) => store.set({ query: event.target.value }),
              onKeyDown: onSearchKeyDown,
            }),
          ),
        ),
        h(
          'div',
          { className: 'pp-tabs' },
          h(
            'button',
            {
              type: 'button',
              className: 'pp-tab',
              'data-active': view.tab === 'mine' ? 'true' : 'false',
              onClick: () => store.set({ tab: 'mine' }),
            },
            translate(lang, 'tabMine') + ' ' + view.mine.length,
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'pp-tab',
              'data-active': isMarket ? 'true' : 'false',
              onClick: () => store.set({ tab: 'market' }),
            },
            translate(lang, 'tabMarket'),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'pp-tab',
              'data-active': isStats ? 'true' : 'false',
              onClick: () => store.set({ tab: 'stats' }),
            },
            translate(lang, 'tabStats'),
          ),
        ),
        h(
          'div',
          { className: 'pp-tagbar' },
          topTags.map((tag) =>
                h(
                  'button',
                  {
                    key: tag,
                    type: 'button',
                    className: 'pp-tag',
                    'data-active': view.query === tag ? 'true' : 'false',
                    title: translate(lang, 'tagFilterHint'),
                    onClick: () => store.set({ query: view.query === tag ? '' : tag }),
                  },
                  tag,
                ),
              ),
            ),
        h('div', { ref: listRef, className: 'pp-list' }, listContent),
        h(
          'div',
          { className: 'pp-foot' },
          h('span', { className: 'pp-foot-text', title: footText, 'aria-live': 'polite' }, footText),
          view.lastBan
            ? h('button', { type: 'button', className: 'pp-undo', onClick: () => undoBan() }, translate(lang, 'unban'))
            : null,
          h('span', { className: 'pp-kbd' }, 'Alt'),
          h('span', { className: 'pp-kbd' }, 'P'),
        ),
      );
    }

    /* ------------------------------------------------------------------ */
    /* Plugin                                                             */
    /* ------------------------------------------------------------------ */

    return {
      inject: ['slots'],
      apply(ctx) {
        store.set({ mine: loadMine() });

        const readLang = () => {
          try {
            const locale = ctx.get('locale');
            const snapshot = locale && typeof locale.getLocale === 'function' ? locale.getLocale() : null;
            const id = snapshot && (snapshot.id || snapshot.locale || snapshot.current);
            return typeof id === 'string' && id.toLowerCase().indexOf('en') === 0 ? 'en' : 'zh';
          } catch (error) {
            return 'zh';
          }
        };

        store.set({ lang: readLang() });

        const locale = ctx.get('locale');
        if (locale && typeof locale.subscribe === 'function') {
          ctx.effect(() => locale.subscribe(() => store.set({ lang: readLang() })), 'prompt-palette-locale');
        }

        ctx.slots.inject('conversation.input.left', () =>
          ctx.slots.register(
            { name: 'conversation.input.left', id: 'prompt-palette', order: 20, label: () => translate(store.get().lang, 'triggerLabel') },
            Trigger,
          ),
        );

        ctx.slots.inject('shell.overlay', () =>
          ctx.slots.register(
            { name: 'shell.overlay', id: 'prompt-palette', order: 200, label: () => translate(store.get().lang, 'panelTitle') },
            Panel,
          ),
        );

        // Alt+P opens or closes the palette from anywhere in the frame. The
        // listener is installed once for the page and removed with the plugin;
        // it stays out of the way when no composer is bound or when the user is
        // typing inside the palette itself.
        const onShortcut = (event) => {
          if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
          if (String(event.key || '').toLowerCase() !== 'p') return;
          if (!store.get().actions) return;
          const target = event.target;
          if (target && typeof target.closest === 'function' && target.closest('[data-prompt-palette]')) return;
          event.preventDefault();
          if (store.get().open) {
            close();
            return;
          }
          openPalette({ anchor: null });
        };

        ctx.effect(() => {
          document.addEventListener('keydown', onShortcut, true);
          return () => document.removeEventListener('keydown', onShortcut, true);
        }, 'prompt-palette-shortcut');
      },
    };
  },
});

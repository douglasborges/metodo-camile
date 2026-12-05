(() => {
  'use strict';

  // PWA self-heal: if this script updates before a stale Home Screen shell, reload the shell too.
  async function ensureLatestInstalledBuild() {
    try {
      const pageBuild = document.querySelector('meta[name="metodo-et-build"]')?.content || '';
      const response = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!response.ok) return;
      const latest = String((await response.json())?.build || '');
      if (!latest || pageBuild === latest) return;
      const attemptKey = 'metodo-et:script-update-attempt:' + latest;
      if (sessionStorage.getItem(attemptKey)) return;
      sessionStorage.setItem(attemptKey, '1');
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.filter(reg => reg.scope.includes('/metodo-camile/')).map(reg => reg.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter(key => key.startsWith('studyos-metodo-et-')).map(key => caches.delete(key)));
      }
      const url = new URL(location.href);
      url.searchParams.set('build', latest);
      url.searchParams.set('refresh', Date.now().toString());
      location.replace(url.toString());
    } catch {}
  }
  window.addEventListener('pageshow', ensureLatestInstalledBuild, { once: true });


  // Espelha a arquitetura estável do Drive Sync atual da StudyOS.
  const CLIENT_ID = '242070309786-1rn9vsc4fo0coaq3e3mptrlf1m9f0kt3.apps.googleusercontent.com';
  const EXPECTED_OAUTH_ORIGIN = 'https://douglasborges.github.io';
  const SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const STORE_KEY = 'metodo-et:camile:v1';
  const META_KEY = 'metodo-et-camile-drive-sync-meta-v1';
  const DEVICE_KEY = 'metodo-et-camile-drive-device-v1';
  const REMOTE_FILE_NAME = 'Metodo ET - Camile - Dados.json';
  const REMOTE_FORMAT = 'metodo-et-camile-cloud-v1';
  const REMOTE_APP_PROPERTY = 'camile-cloud-v1';
  const READ_ONLY = new URLSearchParams(location.search || '').get('mode') === 'read';
  const SAVE_DEBOUNCE_MS = 1800;
  const REMOTE_CHECK_MS = 5 * 60 * 1000;

  let accessToken = '';
  let tokenExpiresAt = 0;
  let tokenClient = null;
  let gsiPromise = null;
  let authWaiter = null;
  let syncing = false;
  let suppressLocalSignal = false;
  let saveTimer = null;
  let remoteTimer = null;
  let button = null;
  let uiState = { code: 'disconnected', detail: 'Seus estudos estão salvos neste dispositivo.' };

  window.__METODO_ET_OAUTH_DIAGNOSTICS__ = Object.freeze({
    clientId: CLIENT_ID,
    expectedOrigin: EXPECTED_OAUTH_ORIGIN,
    currentOrigin: location.origin,
    originMatchesApp: location.origin === EXPECTED_OAUTH_ORIGIN
  });

  const nativeSetItem = Storage.prototype.setItem;
  const nativeRemoveItem = Storage.prototype.removeItem;
  let meta = loadMeta();

  function loadMeta() {
    try { return JSON.parse(localStorage.getItem(META_KEY) || '{}') || {}; }
    catch { return {}; }
  }

  function saveMeta(patch = {}) {
    meta = { ...meta, ...patch };
    nativeSetItem.call(localStorage, META_KEY, JSON.stringify(meta));
    renderButton();
  }

  function nowISO() { return new Date().toISOString(); }
  function validDateMs(value) {
    const n = Date.parse(value || '');
    return Number.isFinite(n) ? n : 0;
  }

  function parseState(raw = localStorage.getItem(STORE_KEY) || '') {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch { return null; }
  }

  function isMetodoETState(state) {
    return Boolean(
      state && typeof state === 'object' && Number(state.version) === 1 &&
      Array.isArray(state.subjects) && Array.isArray(state.sessions)
    );
  }

  function hasMeaningfulLocalData(state) {
    if (!isMetodoETState(state)) return false;
    // As confirmações iniciais da Camile não substituem um diário pessoal remoto.
    if (state.imbituba && !state.sessions.length && !(state.studyEvents || []).length &&
        !(state.reviews?.entries || []).length && !(state.legislation?.sessions || []).length &&
        !state.imbitubaCycle?.index && !state.imbitubaCycle?.minutesInPosition &&
        !(state.imbitubaCycle?.transitions || []).length &&
        !(state.subjects || []).some(subject => (subject.units || []).some(unit =>
          unit.progressEditedAt || unit.studiedTopic || (unit.parts || []).some(part => part.progressEditedAt)))) return false;
    if (state.sessions?.length || state.imports?.length || state.reminders?.length) return true;
    if (Number(state.cycle?.index || 0) !== 0 || Number(state.cycle?.minutes || 0) !== 0) return true;
    return (state.subjects || []).some(subject =>
      subject?.phase === 'solid' || subject?.andresanComplete || subject?.notebooks?.length ||
      (subject?.checkpoints && Object.keys(subject.checkpoints).length) ||
      (subject?.units || []).some(unit => unit?.theoryDone || unit?.batteryDone || unit?.generalDone || unit?.materialReady)
    );
  }

  function deviceId() {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      nativeSetItem.call(localStorage, DEVICE_KEY, id);
    }
    return id;
  }

  function setUI(code, detail = '') {
    uiState = { code, detail };
    renderButton();
  }

  function statusLabel() {
    const labels = {
      disconnected: '☁ Conectar Drive', connecting: '☁ Conectando…', syncing: '☁ Sincronizando…',
      synced: '☁ Sincronizado', dirty: '☁ Pendente', offline: '☁ Offline',
      auth: '☁ Reconectar Drive', error: '☁ Erro no Drive'
    };
    return labels[uiState.code] || labels.disconnected;
  }

  function mountButton() {
    if (button && document.contains(button)) return button;
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'drive-sync-floating';
    button.addEventListener('click', handleSyncButton);
    document.body.appendChild(button);
    renderButton();
    return button;
  }

  function renderButton() {
    if (!button || !document.contains(button)) return;
    const label = statusLabel();
    if (button.textContent !== label) button.textContent = label;
    if (button.dataset.state !== uiState.code) button.dataset.state = uiState.code;
    const title = uiState.detail || label;
    if (button.title !== title) button.title = title;
    const aria = `${label}. ${uiState.detail || ''}`.trim();
    if (button.getAttribute('aria-label') !== aria) button.setAttribute('aria-label', aria);
  }

  function loadGoogleIdentity() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    if (gsiPromise) return gsiPromise;
    gsiPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-metodo-et-gsi="1"]');
      if (existing) {
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', () => reject(new Error('Falha ao carregar a autenticação do Google.')), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.metodoEtGsi = '1';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Falha ao carregar a autenticação do Google.'));
      document.head.appendChild(script);
    }).then(() => {
      if (!window.google?.accounts?.oauth2) throw new Error('A autenticação do Google não ficou disponível.');
    });
    return gsiPromise;
  }

  function assertAppOrigin() {
    if (location.origin !== EXPECTED_OAUTH_ORIGIN) {
      throw new Error(`Origem OAuth inesperada: ${location.origin}. A Método ET · Camile deve abrir em ${EXPECTED_OAUTH_ORIGIN}.`);
    }
  }

  async function initTokenClient() {
    assertAppOrigin();
    if (tokenClient) return tokenClient;
    await loadGoogleIdentity();
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      login_hint: meta.accountEmail || undefined,
      callback: response => {
        if (!authWaiter) return;
        const waiter = authWaiter;
        authWaiter = null;
        if (!response?.access_token || response.error) {
          waiter.reject(new Error(response?.error_description || response?.error || 'Não foi possível autorizar o Google Drive.'));
          return;
        }
        accessToken = response.access_token;
        const seconds = Math.max(60, Number(response.expires_in || 3600));
        tokenExpiresAt = Date.now() + (seconds - 45) * 1000;
        saveMeta({ authorizedOnce: true });
        waiter.resolve(accessToken);
      },
      error_callback: error => {
        if (!authWaiter) return;
        const waiter = authWaiter;
        authWaiter = null;
        waiter.reject(new Error(error?.message || error?.type || 'A janela de autenticação foi fechada.'));
      }
    });
    return tokenClient;
  }

  async function requestToken(interactive = true, forceAccountPicker = false) {
    if (accessToken && Date.now() < tokenExpiresAt) return accessToken;
    if (!navigator.onLine) throw new Error('Sem internet. Seus registros continuam salvos localmente.');
    if (!interactive) throw new Error('A sessão do Google precisa ser renovada. Clique em Reconectar Drive.');
    const client = await initTokenClient();
    if (authWaiter) return authWaiter.promise;

    let resolvePromise, rejectPromise;
    const promise = new Promise((resolve, reject) => { resolvePromise = resolve; rejectPromise = reject; });
    authWaiter = { resolve: resolvePromise, reject: rejectPromise, promise };
    const prompt = forceAccountPicker ? 'select_account' : (meta.authorizedOnce ? (meta.accountEmail ? '' : 'select_account') : 'consent');
    const config = { prompt };
    if (meta.accountEmail && !forceAccountPicker) config.login_hint = meta.accountEmail;
    try { client.requestAccessToken(config); }
    catch (error) { authWaiter = null; rejectPromise(error); }
    return promise;
  }

  async function apiFetch(url, options = {}) {
    if (!accessToken || Date.now() >= tokenExpiresAt) {
      throw new Error('A sessão do Google expirou. Clique em Reconectar Drive.');
    }
    const headers = new Headers(options.headers || {});
    headers.set('Authorization', `Bearer ${accessToken}`);
    const response = await fetch(url, { ...options, headers });
    if (response.status === 401) {
      accessToken = '';
      tokenExpiresAt = 0;
      throw new Error('A sessão do Google expirou. Clique em Reconectar Drive.');
    }
    if (!response.ok) {
      let detail = '';
      try { detail = (await response.json())?.error?.message || ''; }
      catch { detail = await response.text().catch(() => ''); }
      throw new Error(detail || `Google Drive respondeu com erro ${response.status}.`);
    }
    return response;
  }

  async function refreshAccountInfo() {
    try {
      const data = await (await apiFetch('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)')).json();
      const user = data?.user || {};
      if (user.emailAddress) saveMeta({ accountEmail: user.emailAddress, accountName: user.displayName || '' });
      return user;
    } catch (error) {
      console.warn('[Método ET Camile · Drive Sync] Não foi possível identificar a conta conectada.', error);
      return null;
    }
  }

  async function getRemoteFileById(id) {
    if (!id) return null;
    try {
      const fields = encodeURIComponent('id,name,modifiedTime,appProperties');
      return await (await apiFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?fields=${fields}`)).json();
    } catch (error) {
      if (/404|not found|File not found/i.test(String(error?.message || ''))) return null;
      throw error;
    }
  }

  async function queryFiles(q) {
    const params = new URLSearchParams({
      q, spaces: 'drive', pageSize: '10', orderBy: 'modifiedTime desc',
      fields: 'files(id,name,modifiedTime,createdTime,appProperties)'
    });
    const data = await (await apiFetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`)).json();
    return Array.isArray(data.files) ? data.files : [];
  }

  async function findRemoteFile() {
    if (meta.remoteFileId) {
      const byId = await getRemoteFileById(meta.remoteFileId).catch(() => null);
      if (byId) return byId;
      saveMeta({ remoteFileId: null });
    }
    let files = await queryFiles(`trashed=false and appProperties has { key='metodoET' and value='${REMOTE_APP_PROPERTY}' }`);
    if (!files.length) files = await queryFiles(`trashed=false and name='${REMOTE_FILE_NAME.replaceAll("'", "\\'")}'`);
    const file = files[0] || null;
    if (file) saveMeta({ remoteFileId: file.id });
    return file;
  }

  function buildCloudPayload(updatedAt = nowISO()) {
    const state = parseState();
    if (!isMetodoETState(state)) throw new Error('Os dados locais da Método ET não puderam ser lidos.');
    return { format: REMOTE_FORMAT, schemaVersion: 1, updatedAt, deviceId: deviceId(), state };
  }

  function decodeCloudPayload(data, fallbackUpdatedAt = '') {
    if (data?.format === REMOTE_FORMAT && isMetodoETState(data.state)) {
      return { state: data.state, updatedAt: data.updatedAt || fallbackUpdatedAt, deviceId: data.deviceId || '' };
    }
    if (isMetodoETState(data)) return { state: data, updatedAt: data.updatedAt || fallbackUpdatedAt, deviceId: '' };
    throw new Error('O arquivo do Drive não contém um backup válido da Método ET.');
  }

  async function createRemoteFile() {
    const payload = buildCloudPayload();
    const metadata = {
      name: REMOTE_FILE_NAME,
      mimeType: 'application/json',
      description: 'Sincronização automática da Método ET · Estudos da Camile.',
      appProperties: { metodoET: REMOTE_APP_PROPERTY }
    };
    const boundary = `metodo_et_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const body = new Blob([
      `--${boundary}\r\n`, 'Content-Type: application/json; charset=UTF-8\r\n\r\n', JSON.stringify(metadata),
      `\r\n--${boundary}\r\n`, 'Content-Type: application/json; charset=UTF-8\r\n\r\n', JSON.stringify(payload),
      `\r\n--${boundary}--\r\n`
    ]);
    const file = await (await apiFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime', {
      method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body
    })).json();
    saveMeta({
      remoteFileId: file.id, everSynced: true, dirty: false, lastSyncAt: nowISO(),
      localUpdatedAt: payload.updatedAt, lastRemoteUpdatedAt: file.modifiedTime || payload.updatedAt
    });
    return file;
  }

  async function downloadRemoteFile(file) {
    const raw = await (await apiFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`)).text();
    let data;
    try { data = JSON.parse(raw); }
    catch { throw new Error('O arquivo de sincronização do Drive está corrompido ou não é JSON.'); }
    return decodeCloudPayload(data, file.modifiedTime || '');
  }

  async function uploadLocalToRemote(file) {
    const payload = buildCloudPayload();
    const result = await (await apiFetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(file.id)}?uploadType=media&fields=id,modifiedTime`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(payload)
    })).json().catch(() => ({}));
    saveMeta({
      remoteFileId: file.id, everSynced: true, dirty: false, lastSyncAt: nowISO(),
      localUpdatedAt: payload.updatedAt, lastRemoteUpdatedAt: result.modifiedTime || payload.updatedAt
    });
  }

  function applyRemoteState(remote) {
    if (!isMetodoETState(remote.state)) throw new Error('O estado remoto da Método ET é inválido.');
    if (typeof window.__CAMILE_PREPARE_STATE__ !== 'function' || typeof window.__CAMILE_MERGE_STATES__ !== 'function') {
      throw new Error('O planejamento da Camile ainda está carregando. Aguarde e tente sincronizar novamente.');
    }
    const previousRaw = localStorage.getItem(STORE_KEY) || '';
    const local = parseState(previousRaw);
    const preparedRemote = window.__CAMILE_PREPARE_STATE__(remote.state);
    const localIsCurrent = Boolean(local?.imbituba);
    const remoteIsLegacy = !remote.state.imbituba;
    // Uma cópia antiga nunca reinicia o ciclo, as revisões ou os checks novos.
    const primary = localIsCurrent && remoteIsLegacy ? local : preparedRemote;
    const secondary = localIsCurrent && remoteIsLegacy ? preparedRemote : local;
    const merged = secondary && isMetodoETState(secondary)
      ? window.__CAMILE_MERGE_STATES__(primary, secondary) : preparedRemote;
    const nextRaw = JSON.stringify(merged);
    const needsUpload = !READ_ONLY && nextRaw !== JSON.stringify(remote.state);
    suppressLocalSignal = true;
    try {
      if (previousRaw && previousRaw !== nextRaw) {
        nativeSetItem.call(localStorage, 'metodo-et:camile:before-drive-replace:' + Date.now(), previousRaw);
      }
      nativeSetItem.call(localStorage, STORE_KEY, nextRaw);
    }
    finally { suppressLocalSignal = false; }
    saveMeta({
      everSynced: true, dirty: needsUpload, lastSyncAt: nowISO(),
      localUpdatedAt: merged.updatedAt || remote.updatedAt || nowISO(),
      lastRemoteUpdatedAt: remote.updatedAt || nowISO()
    });
    window.dispatchEvent(new Event('metodo-et-state-applied'));
    setUI(needsUpload ? 'dirty' : 'synced', needsUpload
      ? 'Histórico conciliado; enviando o planejamento atualizado ao Drive.'
      : 'Dados do Google Drive aplicados com o histórico preservado.');
  }

  function chooseRemoteOnConflict(message) {
    return window.confirm(`${message}\n\nOK = usar a versão do Google Drive.\nCancelar = manter este dispositivo e enviar esta versão ao Drive.`);
  }

  async function reconcile(file, { initial = false } = {}) {
    const remote = await downloadRemoteFile(file);
    const localState = parseState();
    if (!isMetodoETState(localState)) throw new Error('Os dados locais não puderam ser lidos.');
    const remoteMs = validDateMs(remote.updatedAt || file.modifiedTime);
    const localMs = validDateMs(meta.localUpdatedAt || localState.updatedAt);
    const lastRemoteMs = validDateMs(meta.lastRemoteUpdatedAt);
    const dirty = Boolean(meta.dirty);

    if (localState.imbituba && !remote.state.imbituba) {
      applyRemoteState(remote);
      return;
    }

    if (!meta.everSynced) {
      if (hasMeaningfulLocalData(localState)) {
        const useRemote = chooseRemoteOnConflict('Este dispositivo já possui registros locais e o Drive também possui uma base da Método ET.');
        if (useRemote) applyRemoteState(remote);
        else await uploadLocalToRemote(file);
      } else applyRemoteState(remote);
      return;
    }

    const remoteChanged = remoteMs > lastRemoteMs + 500;
    if (dirty && remoteChanged) {
      const useRemote = chooseRemoteOnConflict('Foram encontradas alterações tanto neste dispositivo quanto no Google Drive.');
      if (useRemote) applyRemoteState(remote);
      else await uploadLocalToRemote(file);
      return;
    }
    if (dirty) { await uploadLocalToRemote(file); return; }
    if (remoteChanged || (initial && remoteMs > localMs + 500)) { applyRemoteState(remote); return; }
    saveMeta({
      remoteFileId: file.id, everSynced: true, dirty: false,
      lastSyncAt: nowISO(), lastRemoteUpdatedAt: remote.updatedAt || file.modifiedTime || meta.lastRemoteUpdatedAt
    });
  }

  async function syncNow({ initial = false, interactiveAuth = false, forceAccountPicker = false, previousEmail = '' } = {}) {
    if (syncing) return;
    if (!navigator.onLine) {
      setUI('offline', 'Sem internet. Seus registros continuam salvos neste dispositivo.');
      return;
    }
    syncing = true;
    let completed = false;
    setUI(interactiveAuth ? 'connecting' : 'syncing', interactiveAuth ? 'Abrindo sua conta Google…' : 'Sincronizando seus estudos…');
    try {
      if (!accessToken || Date.now() >= tokenExpiresAt) await requestToken(interactiveAuth, forceAccountPicker);
      const account = await refreshAccountInfo();
      if (previousEmail && account?.emailAddress && account.emailAddress !== previousEmail) saveMeta({ remoteFileId: null, everSynced: false, lastRemoteUpdatedAt: null, lastSyncAt: null });
      const file = await findRemoteFile();
      if (READ_ONLY) {
        if (!file) throw new Error('Nenhum backup do iPhone foi encontrado neste Drive. Sincronize primeiro pelo iPhone.');
        const remote = await downloadRemoteFile(file);
        if (!isMetodoETState(remote.state)) throw new Error('Backup remoto da Camile inválido.');
        const local = parseState();
        const freshRemote = validDateMs(remote.updatedAt || file.modifiedTime) > validDateMs(meta.lastRemoteUpdatedAt) + 500;
        // Evitar loop de reload quando o iPhone ainda tem schema antigo: após a
        // primeira leitura, o Mac migra o JSON apenas para visualização local.
        const hasLocalRemoteCheckpoint = Boolean(meta.everSynced && meta.lastRemoteUpdatedAt);
        const needsDownload = !isMetodoETState(local) || (freshRemote && JSON.stringify(local)!==JSON.stringify(remote.state)) ||
          (!hasLocalRemoteCheckpoint && JSON.stringify(local)!==JSON.stringify(remote.state));
        if(needsDownload)applyRemoteState(remote);
        else saveMeta({remoteFileId:file.id,everSynced:true,dirty:false,lastSyncAt:nowISO(),
          localUpdatedAt:local?.updatedAt||nowISO(),lastRemoteUpdatedAt:remote.updatedAt||file.modifiedTime||nowISO()});
      } else if(!file)await createRemoteFile();
      else await reconcile(file, { initial });
      setUI(meta.dirty ? 'dirty' : 'synced', meta.dirty ? 'Planejamento atualizado salvo; concluindo a sincronização.' : `Última sincronização: ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`);
      completed = true;
    } catch (error) {
      const message = String(error?.message || error || 'Falha ao sincronizar.');
      if (/sessão do Google expirou|autorizar|token|auth|origin|oauth|popup|interaction|consent|account|closed/i.test(message)) {
        setUI('auth', message);
      } else if (!navigator.onLine) {
        setUI('offline', 'Sem internet. Seus dados locais estão preservados.');
      } else if (/importe ou restaure/i.test(message)) {
        setUI('disconnected', message);
      } else {
        setUI('error', message);
      }
      console.error('[Método ET Drive Sync · StudyOS architecture]', error);
    } finally {
      syncing = false;
      if (completed && !READ_ONLY && meta.dirty && accessToken && Date.now() < tokenExpiresAt && navigator.onLine) scheduleUpload();
    }
  }

  async function handleSyncButton() {
    const needsAuth = !accessToken || Date.now() >= tokenExpiresAt;
    await syncNow({ initial: true, interactiveAuth: needsAuth });
  }

  function scheduleUpload() {
    clearTimeout(saveTimer);
    if (!navigator.onLine) {
      setUI('offline', 'Alteração salva localmente; será sincronizada quando houver internet.');
      return;
    }
    if (!accessToken || Date.now() >= tokenExpiresAt) {
      setUI('dirty', 'Alteração salva localmente. Clique para reconectar e enviar ao Drive.');
      return;
    }
    saveTimer = setTimeout(() => syncNow({ initial: false, interactiveAuth: false }), SAVE_DEBOUNCE_MS);
  }

  function noteLocalChange() {
    if (suppressLocalSignal || READ_ONLY) return;
    saveMeta({ dirty: true, localUpdatedAt: nowISO() });
    setUI(navigator.onLine ? 'dirty' : 'offline', navigator.onLine
      ? 'Alteração salva neste dispositivo; sincronização pendente.'
      : 'Alteração salva neste dispositivo; sincroniza quando a internet voltar.');
    scheduleUpload();
  }

  function patchLocalStorage() {
    if (window.__METODO_ET_DRIVE_STORAGE_PATCHED__) return;
    window.__METODO_ET_DRIVE_STORAGE_PATCHED__ = true;
    Storage.prototype.setItem = function(key, value) {
      nativeSetItem.call(this, key, value);
      if (this === localStorage && key === STORE_KEY && !suppressLocalSignal) queueMicrotask(noteLocalChange);
    };
    Storage.prototype.removeItem = function(key) {
      nativeRemoveItem.call(this, key);
      if (this === localStorage && key === STORE_KEY && !suppressLocalSignal) queueMicrotask(noteLocalChange);
    };
  }

  function startRemoteTimer() {
    clearInterval(remoteTimer);
    remoteTimer = setInterval(() => {
      if (document.visibilityState !== 'visible' || !navigator.onLine || syncing || meta.dirty ||
          !accessToken || Date.now() >= tokenExpiresAt) return;
      syncNow({ initial: true, interactiveAuth: false });
    }, REMOTE_CHECK_MS);
  }

  function boot() {
    if(!READ_ONLY)patchLocalStorage();
    mountButton();
    if (!READ_ONLY && window.__CAMILE_CURRICULUM_MIGRATED__) {
      saveMeta({dirty:true});
      window.__CAMILE_CURRICULUM_MIGRATED__ = false;
    }
    if (!navigator.onLine) setUI('offline', 'Sem internet. Seus registros continuam salvos localmente.');
    else if (READ_ONLY) setUI('auth', 'Modo consulta no Mac: conecte o mesmo Google Drive do iPhone para atualizar a visualização.');
    else if (meta.dirty) setUI('dirty', 'Há alterações locais esperando sincronização.');
    else if (meta.authorizedOnce) setUI('auth', 'Clique para reconectar ao Google Drive nesta sessão.');
    else setUI('disconnected', 'Clique para ativar a sincronização com o Google Drive.');
    startRemoteTimer();
  }

  window.addEventListener('metodo-et-drive-sync-now', () => {
    const needsAuth = !accessToken || Date.now() >= tokenExpiresAt;
    syncNow({ initial: true, interactiveAuth: needsAuth });
  });

  window.addEventListener('metodo-et-drive-switch-account', () => {
    const previousEmail = meta.accountEmail || '';
    accessToken = '';
    tokenExpiresAt = 0;
    tokenClient = null;
    syncNow({ initial: true, interactiveAuth: true, forceAccountPicker: true, previousEmail });
  });

  window.addEventListener('online', () => {
    if (meta.dirty) setUI('dirty', 'Internet voltou. Clique para sincronizar com o Drive.');
    else if (accessToken && Date.now() < tokenExpiresAt) setUI('synced', 'Conectado ao Google Drive.');
    else setUI(meta.authorizedOnce ? 'auth' : 'disconnected', 'Clique para conectar ao Google Drive.');
  });

  window.addEventListener('offline', () => {
    setUI('offline', 'Sem internet. Seus registros continuam salvos localmente.');
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && navigator.onLine && !syncing && !meta.dirty &&
        accessToken && Date.now() < tokenExpiresAt) {
      syncNow({ initial: true, interactiveAuth: false });
    }
  });

  window.MetodoETDriveSync = {
    sync: () => syncNow({ initial: true, interactiveAuth: true }),
    status: () => ({ ...uiState, meta: { ...meta } })
  };

  const start = () => {
    if ('requestIdleCallback' in window) requestIdleCallback(boot, { timeout: 1200 });
    else setTimeout(boot, 300);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
})();

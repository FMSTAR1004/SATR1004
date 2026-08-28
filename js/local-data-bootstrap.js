/* ══════════════════════════════════════════════════════════════
   [LOCAL-DATA-BOOTSTRAP] 로컬 최초 실행 시 프로젝트 안의 data/ 폴더 자동 반영

   - 브라우저에 저장된 경기 기록/선수 데이터가 하나도 없는 "최초 1회" 상태에서만,
     같은 출처(same-origin)에 있는 data.json / data/index.json / data/core.json /
     data/history/*.json 을 읽어와 화면에 반영합니다.
   - 이미 로컬에 데이터가 있거나(재방문), 예전에 이 부트스트랩이 이미 한 번
     실행된 적이 있으면 다시 실행하지 않습니다.
   - GitHub 원격 동기화(다른 기기와의 실시간 공유, 수동 저장 등)와는 완전히 별개로
     동작하는 "최초 세팅/로컬 테스트" 전용 보조 기능입니다. 이 로직이 실행됐다고
     해서 이후 GitHub 자동/수동 저장 동작이 바뀌지는 않습니다.
   ══════════════════════════════════════════════════════════════ */
(function(){
  const FLAG_KEY = 'su_local_data_bootstrap_done_v1';

  function _hasAnyLocalRecordData(){
    try{
      if(localStorage.getItem(FLAG_KEY) === '1') return true;
      const pCount = (typeof players !== 'undefined' && Array.isArray(players)) ? players.length : 0;
      if(pCount > 0) return true;
      const keys = ['indM','gjM','ttM','univM','ckM','miniM','proM','comps'];
      for(const k of keys){
        try{
          if(typeof window[k] !== 'undefined' && Array.isArray(window[k]) && window[k].length > 0) return true;
        }catch(e){}
      }
    }catch(e){}
    return false;
  }

  function _localPath(repoPath){
    // GitHub 저장 경로(star-datacenter/xxx)를 프로젝트 루트 기준 상대경로로 변환
    return String(repoPath || '').replace(/^star-datacenter\//, '');
  }

  async function _fetchLocalJson(repoPath){
    const url = new URL(_localPath(repoPath), window.location.href).href + '?_=' + Date.now();
    const res = await fetch(url, { cache: 'no-store' });
    if(!res.ok) throw new Error('local fetch failed (' + res.status + '): ' + repoPath);
    const text = (await res.text()).replace(/^\uFEFF/, '').trim();
    if(!text || text.startsWith('<')) throw new Error('invalid local file: ' + repoPath);
    let d = JSON.parse(text);
    if(d && typeof d._lz === 'string' && window.LZString){
      d = JSON.parse(window.LZString.decompressFromBase64(d._lz));
    }
    return d;
  }

  async function _fetchLocalSplitData(idx){
    const months = Array.isArray(idx && idx.historyMonths) ? idx.historyMonths : [];
    const core = await _fetchLocalJson(String(idx.corePath || 'star-datacenter/data/core.json'));
    const historyDir = String(idx.historyDir || 'star-datacenter/data/history');
    const monthParts = await Promise.all(
      months.map(mk => _fetchLocalJson(`${historyDir}/${mk}.json`).catch(() => null))
    );
    const out = { ...(core || {}), savedAt: Number((idx && idx.savedAt) || (core && core.savedAt) || Date.now()) || Date.now() };
    if(typeof _mergeMonthPartsIntoData === 'function'){
      return _mergeMonthPartsIntoData(out, monthParts.filter(Boolean));
    }
    // 병합 유틸을 아직 못 쓰는 로드 순서라면, core만이라도 반영(월별 세부 기록은 생략)
    return out;
  }

  async function _fetchLocalData(){
    try{
      const entry = await _fetchLocalJson('star-datacenter/data.json');
      if(entry && entry.splitStore){
        const idx = entry.indexPath ? await _fetchLocalJson(entry.indexPath) : entry;
        return await _fetchLocalSplitData(idx);
      }
      return entry;
    }catch(e){
      try{
        const idx = await _fetchLocalJson('star-datacenter/data/index.json');
        return await _fetchLocalSplitData(idx);
      }catch(e2){
        return null;
      }
    }
  }

  window._tryLocalDataBootstrap = async function(){
    try{
      if(_hasAnyLocalRecordData()) return false;
      const data = await _fetchLocalData();
      if(!data) return false;
      if(typeof _applyCloudData === 'function'){
        _applyCloudData(data);
      }
      try{ if(typeof localSave === 'function') localSave(); }catch(e){}
      try{ localStorage.setItem(FLAG_KEY, '1'); }catch(e){}
      try{ if(typeof window.refreshCloudSyncStatus === 'function') window.refreshCloudSyncStatus('📂 로컬 data 폴더에서 초기 데이터를 불러왔습니다', '#2563eb'); }catch(e){}
      return true;
    }catch(e){
      console.warn('[local-data-bootstrap] failed:', e && e.message ? e.message : e);
      return false;
    }
  };
})();

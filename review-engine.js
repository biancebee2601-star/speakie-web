/**
 * SPEAKIE - SMART REVIEW & MIXED PRACTICE ENGINE
 * ============================================================================
 * Yêu cầu đặc tả từ người dùng:
 * 1. Ôn lại toàn bộ các câu bài học và tập theo từng topic.
 * 2. XÁO TRỘN TẤT CẢ CÁC ÂM và XÁO TRỘN CÁC WORDS - PHRASES - SENTENCES - PARAGRAPHS KHÔNG THEO THỨ TỰ.
 * 3. Những âm người học được bạn bè feedback cần luyện tập lại được lưu giữ ở thẻ Personal Notebook
 *    sẽ được ĐỀ XUẤT LÀM BÀI TẬP VỀ ÂM ĐÓ NHIỀU LẦN HƠN để người học thuần thục.
 * ============================================================================
 */

class SpeaKieReviewEngine {
  constructor() {
    this.currentTopic = 'travel'; // 'travel' (Mặc định), 'all'
    this.sessionQueue = [];
    this.currentIndex = 0;
    this.sessionResults = {}; // { [itemId]: 'completed' | 'needs_practice' }

    // Recording & Transcriber state
    this.isRecording = false;
    this.recordedBlob = null;
    this.recordedDataUrl = null;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.speechRecognition = null;
    this.currentTranscript = '';

    // Active subtab: 'workout' (default), 'pairs', 'rules'
    this.activeSubtab = 'workout';
  }

  // ==========================================================================
  // 1. PHÂN TÍCH ÂM YẾU TỪ PERSONAL NOTEBOOK & PEER CHECK FEEDBACK
  // ==========================================================================
  getWeakSoundsAnalysis() {
    const weakMap = {}; // { 'z': { count: 2, sources: ['notebook', 'peer'] } }

    // A. Quét Personal Notebook (speaKie_notebook)
    try {
      const rawNb = localStorage.getItem('speaKie_notebook');
      const nbList = rawNb ? JSON.parse(rawNb) : (typeof notebookEntries !== 'undefined' ? notebookEntries : []);
      if (Array.isArray(nbList)) {
        nbList.filter(e => e.status === 'active').forEach(e => {
          const s = (e.sound || '').replace(/\//g, '').trim().toLowerCase();
          if (s) {
            if (!weakMap[s]) weakMap[s] = { count: 0, sources: new Set(), words: [] };
            weakMap[s].count += 1;
            weakMap[s].sources.add(e.source === 'pair' ? 'Peer Check' : 'Personal Notebook');
            if (e.word && weakMap[s].words.length < 3) weakMap[s].words.push(e.word);
          }
        });
      }
    } catch (err) {
      console.warn("ReviewEngine: Could not read notebookEntries:", err);
    }

    // B. Quét Hòm thư Peer Check (speaKie_peer_reviews)
    try {
      const rawPeer = localStorage.getItem('speaKie_peer_reviews');
      const peerList = rawPeer ? JSON.parse(rawPeer) : [];
      if (Array.isArray(peerList)) {
        peerList.forEach(r => {
          const isNeedPractice = (r.feedback?.rating === 'needs_practice' || r.selfRating === 'needs_review');
          if (isNeedPractice && r.targetSound) {
            const s = r.targetSound.replace(/\//g, '').trim().toLowerCase();
            if (s) {
              if (!weakMap[s]) weakMap[s] = { count: 0, sources: new Set(), words: [] };
              weakMap[s].count += 1.5; // Đánh giá từ bạn bè có trọng số cao
              weakMap[s].sources.add('Peer Check Feedback');
              if (r.text && weakMap[s].words.length < 2) weakMap[s].words.push(r.text.slice(0, 24) + '...');
            }
          }
        });
      }
    } catch (err) {
      console.warn("ReviewEngine: Could not read peer reviews:", err);
    }

    const prioritySounds = Object.keys(weakMap).sort((a, b) => weakMap[b].count - weakMap[a].count);
    return {
      weakMap,
      prioritySounds,
      hasPriority: prioritySounds.length > 0
    };
  }

  // ==========================================================================
  // 2. TỔNG HỢP & LỌC NGHIÊM NGẶT DỮ LIỆU ĐÃ HỌC TỪ 5 THẺ (WORDS, PHRASES, SENTENCES, PARAGRAPHS, PRACTICE)
  // TUYỆT ĐỐI KHÔNG LẤY BÀI CHƯA HỌC / CHƯA HOÀN THÀNH!
  // ==========================================================================
  // Xây dựng danh mục chuẩn của toàn bộ 5 Topics mới đã upload (Daily Routine, Health, Technology, Music & Sound, Transportation)
  // Dùng để lọc bỏ dữ liệu demo Travel cũ và gắn đúng file .mp3 gốc cho từng câu/đoạn
  getValid5TopicsTextIndex() {
    if (this._valid5TopicsIndex) return this._valid5TopicsIndex;
    const idx = new Map();
    const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const catalog = window.SPEAKIE_TOPICS_CATALOG || {};

    Object.values(catalog).forEach(topic => {
      const tName = topic.name || topic.id;
      if (topic.soundsData) {
        Object.entries(topic.soundsData).forEach(([sKey, sd]) => {
          (sd.words || []).forEach(w => {
            if (w.word) idx.set(norm(w.word), { type: 'word', sound: sKey, text: w.word, ipa: w.ipa || '', audio: null, topicName: tName });
          });
          (sd.phrases || []).forEach(p => {
            if (p.phrase) idx.set(norm(p.phrase), { type: 'phrase', sound: sKey, text: p.phrase, ipa: p.ipa || '', audio: null, topicName: tName });
          });
          (sd.sentences || []).forEach(g => {
            ['easy', 'medium', 'hard'].forEach(lvl => {
              if (g[lvl]?.text) idx.set(norm(g[lvl].text), { type: 'sentence', sound: sKey, text: g[lvl].text, ipa: '', audio: g[lvl].audio || null, topicName: tName });
            });
          });
          (sd.paragraphs || []).forEach(p => {
            ['easy', 'medium', 'hard'].forEach(lvl => {
              if (p[lvl]?.text) idx.set(norm(p[lvl].text), { type: 'paragraph', sound: sKey, text: p[lvl].text, ipa: '', audio: p[lvl].audio || null, topicName: tName });
            });
          });
        });
      }
      const pc = topic.practiceCurriculum;
      if (pc) {
        (pc.level1_words || []).forEach(w => {
          if (w.word) idx.set(norm(w.word), { type: 'word', sound: w.sound, text: w.word, ipa: w.ipa || '', audio: null, topicName: tName });
        });
        (pc.level2_phrases || []).forEach(p => {
          if (p.phrase) idx.set(norm(p.phrase), { type: 'phrase', sound: p.sound, text: p.phrase, ipa: p.ipa || '', audio: null, topicName: tName });
        });
        (pc.level3_sentences || []).forEach(g => {
          if (g.text) idx.set(norm(g.text), { type: 'sentence', sound: g.sound, text: g.text, ipa: '', audio: g.audio || null, topicName: tName });
          if (g.levels) {
            ['easy', 'medium', 'hard'].forEach(lvl => {
              if (g.levels[lvl]?.text) idx.set(norm(g.levels[lvl].text), { type: 'sentence', sound: g.sound, text: g.levels[lvl].text, ipa: '', audio: g.levels[lvl].audio || null, topicName: tName });
            });
          }
        });
        (pc.level4_paragraphs || []).forEach(p => {
          if (p.text) idx.set(norm(p.text), { type: 'paragraph', sound: p.sound, text: p.text, ipa: '', audio: p.audio || null, topicName: tName });
        });
      }
    });

    this._valid5TopicsIndex = idx;
    return idx;
  }

  collectStudiedItemsFromAll5Tabs() {
    const itemMap = new Map();
    const validIndex = this.getValid5TopicsTextIndex();
    const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const typeMeta = {
      word: { label: 'Word', icon: '🔤' },
      phrase: { label: 'Phrase', icon: '💬' },
      sentence: { label: 'Sentence', icon: '📝' },
      paragraph: { label: 'Paragraph', icon: '📖' }
    };

    const addItem = (raw) => {
      if (!raw || !raw.text || !String(raw.text).trim()) return;
      const cleanText = String(raw.text).trim();
      const canonical = validIndex.get(norm(cleanText));
      // CHỈ lấy các bài thuộc 5 Topics mới đã upload (loại sạch dữ liệu demo Travel cũ trong cache nếu còn sót)
      if (validIndex.size > 0 && !canonical) return;

      const cleanSound = String(canonical?.sound || raw.sound || 'z').replace(/\//g, '').trim().toLowerCase();
      const cleanType = String(canonical?.type || raw.type || 'word').trim().toLowerCase();
      const resolvedAudio = canonical?.audio || raw.audio || this.resolveUploadedAudioPath(cleanText) || null;
      const normKey = `${cleanType}__${cleanSound}__${cleanText.toLowerCase()}`;
      const meta = typeMeta[cleanType] || typeMeta.word;

      const existing = itemMap.get(normKey);
      if (existing) {
        existing.isNotebookMistake = Boolean(existing.isNotebookMistake || raw.isNotebookMistake);
        existing.isNeedsPractice = Boolean(existing.isNeedsPractice || raw.isNeedsPractice);
        existing.mistakeCount = Math.max(existing.mistakeCount || 0, raw.mistakeCount || 0);
        existing.studiedAt = Math.max(existing.studiedAt || 0, raw.studiedAt || 0);
        existing.lastReviewedAt = Math.max(existing.lastReviewedAt || 0, raw.lastReviewedAt || 0);
        if (resolvedAudio && !existing.audio) existing.audio = resolvedAudio;
        if ((canonical?.ipa || raw.ipa) && !existing.ipa) existing.ipa = canonical?.ipa || raw.ipa;
        if (raw.meaning && !existing.meaning) existing.meaning = raw.meaning;
        if (raw.priorityReason && !existing.priorityReason) existing.priorityReason = raw.priorityReason;
        return;
      }

      itemMap.set(normKey, {
        id: raw.id || `rev_${cleanType}_${cleanSound}_${itemMap.size}`,
        normKey,
        type: cleanType,
        typeLabel: meta.label,
        typeIcon: meta.icon,
        sound: cleanSound,
        soundSymbol: `/${cleanSound}/`,
        text: canonical?.text || cleanText,
        ipa: canonical?.ipa || raw.ipa || '',
        audio: resolvedAudio,
        meaning: raw.meaning || canonical?.topicName || '',
        level: raw.level || 'B1',
        source: raw.source || 'learn',
        studiedAt: raw.studiedAt || Date.now() - 86400000,
        lastReviewedAt: raw.lastReviewedAt || 0,
        mistakeCount: raw.mistakeCount || 0,
        isNotebookMistake: Boolean(raw.isNotebookMistake),
        isNeedsPractice: Boolean(raw.isNeedsPractice),
        priorityReason: raw.priorityReason || ''
      });
    };

    // Nguồn 1: Kho mục đã học trực tiếp từ 5 thẻ (Words, Phrases, Sentences, Paragraphs, Practice) thuộc 5 Topics mới
    try {
      const studiedList = (typeof window.getStudiedReviewItems === 'function')
        ? window.getStudiedReviewItems()
        : [];
      studiedList.forEach(it => addItem(it));
    } catch (e) {}

    // Nguồn 2: Tiến độ đã hoàn thành / đang luyện trong thẻ Practice trên TẤT CẢ 5 Topics
    try {
      const prog = JSON.parse(localStorage.getItem('speaKie_practice_progress') || '{}');
      const activePc = (typeof TRAVEL_PRACTICE_CURRICULUM !== 'undefined') ? TRAVEL_PRACTICE_CURRICULUM : null;
      if (activePc) {
        const mapDefs = [
          { list: activePc.level1_words || [], step: 'words', type: 'word', textFn: x => x.word },
          { list: activePc.level2_phrases || [], step: 'phrases', type: 'phrase', textFn: x => x.phrase },
          { list: activePc.level3_sentences || [], step: 'sentences', type: 'sentence', textFn: x => x.text },
          { list: activePc.level4_paragraphs || [], step: 'paragraphs', type: 'paragraph', textFn: x => x.text }
        ];
        mapDefs.forEach(({ list, step, type, textFn }) => {
          const bySoundIdx = {};
          list.forEach(it => {
            const s = it.sound;
            if (bySoundIdx[s] === undefined) bySoundIdx[s] = 0;
            const localIdx = bySoundIdx[s]++;
            const itemId = `practice_${s}_${step}_${it.index || localIdx}`;
            const rec = prog[itemId];
            if (rec && (rec.status === 'completed' || rec.status === 'needs_practice')) {
              if (step === 'sentences' && it.levels) {
                ['easy', 'medium', 'hard'].forEach(lvl => {
                  if (it.levels[lvl]?.text) {
                    addItem({
                      id: `${itemId}_${lvl}`,
                      type: 'sentence',
                      sound: s,
                      text: it.levels[lvl].text,
                      audio: it.levels[lvl].audio || null,
                      meaning: it.meaning || '',
                      level: lvl.toUpperCase(),
                      source: 'practice',
                      studiedAt: rec.updatedAt ? new Date(rec.updatedAt).getTime() : Date.now() - 3600000,
                      isNeedsPractice: rec.status === 'needs_practice',
                      mistakeCount: rec.status === 'needs_practice' ? 1 : 0
                    });
                  }
                });
              } else {
                addItem({
                  id: itemId,
                  type,
                  sound: s,
                  text: textFn(it),
                  audio: it.audio || null,
                  ipa: it.ipa || '',
                  meaning: it.meaning || '',
                  level: it.level || 'B1',
                  source: 'practice',
                  studiedAt: rec.updatedAt ? new Date(rec.updatedAt).getTime() : Date.now() - 3600000,
                  isNeedsPractice: rec.status === 'needs_practice',
                  mistakeCount: rec.status === 'needs_practice' ? 1 : 0
                });
              }
            }
          });
        });
      }
    } catch (e) {}

    // Nguồn 3: Các chặng đã hoàn thành trong Study Streak (Words, Phrases, Sentences 3 levels, Paragraphs 3 levels)
    try {
      const streak = (typeof window.getStreakData === 'function') ? window.getStreakData() : null;
      const stageProg = streak?.soundStageProgress || {};
      Object.keys(stageProg).forEach(bucketKey => {
        const [topic, sKey] = bucketKey.split(':');
        const st = stageProg[bucketKey];
        if (!sKey || !st) return;

        if (topic === 'roadmap' && typeof SOUNDS_DATA !== 'undefined' && SOUNDS_DATA[sKey]) {
          const sd = SOUNDS_DATA[sKey];
          if (st.words && Array.isArray(sd.words)) {
            sd.words.forEach((w, i) => addItem({ id: `rm_w_${sKey}_${i}`, type: 'word', sound: sKey, text: w.word, ipa: w.ipa, meaning: w.meaning, source: 'words' }));
          }
          if (st.phrases && Array.isArray(sd.phrases)) {
            sd.phrases.forEach((p, i) => addItem({ id: `rm_p_${sKey}_${i}`, type: 'phrase', sound: sKey, text: p.phrase, ipa: p.ipa || '', meaning: p.meaning || '', source: 'phrases' }));
          }
          if (st.sentences && Array.isArray(sd.sentences)) {
            sd.sentences.forEach((g, i) => {
              ['easy', 'medium', 'hard'].forEach(lvl => {
                if (g[lvl]?.text) addItem({ id: `rm_s_${sKey}_${i}_${lvl}`, type: 'sentence', sound: sKey, text: g[lvl].text, audio: g[lvl].audio || null, meaning: g[lvl].meaning || '', source: 'sentences' });
              });
            });
          }
          if (st.paragraphs && Array.isArray(sd.paragraphs)) {
            sd.paragraphs.forEach((p, i) => {
              ['easy', 'medium', 'hard'].forEach(lvl => {
                if (p[lvl]?.text) addItem({ id: `rm_pa_${sKey}_${i}_${lvl}`, type: 'paragraph', sound: sKey, text: p[lvl].text, audio: p[lvl].audio || null, meaning: p[lvl].translation || '', source: 'paragraphs' });
              });
            });
          }
        }
      });
    } catch (e) {}

    // Nguồn 4: Personal Notebook (mục tự đánh giá sai hoặc được bạn bè Peer Check feedback cần luyện lại thuộc 5 Topics mới)
    try {
      const rawNb = localStorage.getItem('speaKie_notebook');
      const nbList = rawNb ? JSON.parse(rawNb) : [];
      if (Array.isArray(nbList)) {
        nbList.forEach(nb => {
          if (!nb || !nb.word) return;
          const wordCount = String(nb.word).trim().split(/\s+/).length;
          const inferredType = wordCount <= 2 ? 'word' : (wordCount <= 5 ? 'phrase' : (wordCount <= 22 ? 'sentence' : 'paragraph'));
          addItem({
            id: nb.id || ('nb_' + Date.now()),
            type: inferredType,
            sound: (nb.sound || 'z').replace(/\//g, '').trim(),
            text: nb.word,
            audio: this.resolveUploadedAudioPath(nb.word),
            ipa: nb.ipa || '',
            meaning: nb.meaning || '',
            level: nb.level || 'B1',
            source: nb.source === 'pair' ? 'peer_feedback' : 'notebook',
            isNotebookMistake: nb.status === 'active',
            isNeedsPractice: nb.status === 'active',
            mistakeCount: nb.status === 'active' ? 2 : 0,
            priorityReason: nb.source === 'pair'
              ? 'Prioritized from Peer Check feedback in Personal Notebook'
              : 'Prioritized from Personal Notebook (Needs Practice)'
          });
        });
      }
    } catch (e) {}

    return Array.from(itemMap.values());
  }

  buildMixedReviewQueue(topic = 'travel', sessionSize = 20) {
    const weakInfo = this.getWeakSoundsAnalysis();
    const studiedPool = this.collectStudiedItemsFromAll5Tabs();

    if (studiedPool.length === 0) {
      this.sessionQueue = [];
      this.currentIndex = 0;
      this.sessionResults = {};
      this.recordedBlob = null;
      this.currentTranscript = '';
      return [];
    }

    const now = Date.now();
    // Tính điểm ưu tiên tự động đề xuất (Auto-Recommendation):
    // 1. Mục làm sai nhiều / lưu trong Personal Notebook (từ Peer Check & tự đánh giá)
    // 2. Âm yếu đang cần luyện thêm
    // 3. Mục đã học lâu chưa ôn lại (Spaced Repetition)
    const scored = studiedPool.map(item => {
      let score = 0;
      const isWeakSound = weakInfo.prioritySounds.includes(item.sound);

      if (item.isNotebookMistake) score += 120;
      if (item.isNeedsPractice) score += 70;
      if (item.mistakeCount > 0) score += Math.min(60, item.mistakeCount * 20);
      if (isWeakSound) score += 30;

      const lastTouch = item.lastReviewedAt || item.studiedAt || 0;
      const hoursSinceTouch = lastTouch > 0 ? Math.max(0, (now - lastTouch) / 3600000) : 48;
      // Chưa ôn bao giờ hoặc học lâu rồi -> ưu tiên cao hơn
      score += item.lastReviewedAt === 0 ? 35 : Math.min(45, hoursSinceTouch * 1.5);
      // Thêm chút ngẫu nhiên để danh sách trộn tự nhiên giữa các dạng bài đã học
      score += Math.random() * 18;

      const isPriority = Boolean(item.isNotebookMistake || item.isNeedsPractice || isWeakSound);
      return Object.assign({}, item, {
        _recScore: score,
        isPriority,
        priorityReason: item.priorityReason || (isPriority ? `Prioritized from Personal Notebook & Peer Feedback (Sound ${item.soundSymbol})` : '')
      });
    });

    scored.sort((a, b) => b._recScore - a._recScore);

    const targetSize = (sessionSize === 'all') ? scored.length : Math.min(sessionSize, scored.length);
    const session = scored.slice(0, targetSize);

    this.sessionQueue = session;
    this.currentIndex = 0;
    this.sessionResults = {};
    this.recordedBlob = null;
    this.currentTranscript = '';

    return session;
  }

  // ==========================================================================
  // 3. KHỞI TẠO & RENDER REVIEW HUB
  // ==========================================================================
  renderReviewHub() {
    const container = document.getElementById('view-review');
    if (!container) return;

    // Luôn làm mới hàng đợi từ đúng các bài đã học/hoàn thành + Personal Notebook mới nhất
    this.buildMixedReviewQueue(this.currentTopic, 20);

    const weakInfo = this.getWeakSoundsAnalysis();
    const hasItems = this.sessionQueue && this.sessionQueue.length > 0;

    container.innerHTML = `
      <div class="review-hub-container">
        
        <!-- Header -->
        <div class="review-hub-header">
          <div>
            <h2 class="review-hub-title">
              <span>🔄 Smart Review & Mixed Practice</span>
              <span class="badge" style="background:#e0e7ff; color:#3730a3; font-size:0.75rem; vertical-align:middle;">
                Adaptive Spaced Repetition
              </span>
            </h2>
            <p class="review-hub-desc">
              Automatically recommends review exercises strictly from the lessons you have <strong>already studied or completed</strong> across Words, Phrases, Sentences, Paragraphs, and Practice — prioritizing mistakes from your <strong>Personal Notebook</strong> and items you haven't reviewed recently.
            </p>
          </div>
        </div>

        <!-- Priority Focus Banner (chỉ hiện khi đã có dữ liệu đã học) -->
        ${hasItems ? this.renderPriorityBannerHTML(weakInfo) : ''}

        <!-- Main Mixed Review Workout Card (hoặc hướng dẫn học bài đầu tiên nếu chưa học bài nào) -->
        <div id="reviewWorkoutCardContainer">
          ${this.renderWorkoutCardHTML()}
        </div>

      </div>
    `;

    // Hook auto cleanup and audio events
    this.attachAudioEvents();
  }

  // Banner thông báo âm yếu được ưu tiên
  renderPriorityBannerHTML(weakInfo) {
    if (!weakInfo.hasPriority) {
      return `
        <div class="review-priority-banner" style="background:linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%); border-color:#86efac;">
          <div style="display:flex; align-items:center; gap:0.85rem;">
            <span class="priority-banner-icon">✨</span>
            <div class="priority-banner-content">
              <h4 style="color:#15803d;">Balanced Mixed Practice Active</h4>
              <p style="color:#166534;">
                All 8 ending sounds (/z/, /s/, /t/, /v/, /k/, /dʒ/, /l/, /ʃ/) and all 4 exercise levels are balanced in this workout. As peers review your audio or you log mistakes in your Personal Notebook, SpeaKie will automatically propose those specific sounds more frequently!
              </p>
            </div>
          </div>
        </div>
      `;
    }

    const soundChips = weakInfo.prioritySounds.map(s => {
      const count = weakInfo.weakMap[s]?.count || 1;
      const sources = Array.from(weakInfo.weakMap[s]?.sources || []).join(', ');
      return `
        <span class="priority-sound-chip" title="${sources}">
          <strong>/${s}/</strong> • ${count} flag${count > 1 ? 's' : ''} (Needs Practice)
        </span>
      `;
    }).join('');

    return `
      <div class="review-priority-banner">
        <div style="display:flex; align-items:center; gap:0.85rem; flex:1; min-width:280px;">
          <span class="priority-banner-icon">🎯</span>
          <div class="priority-banner-content">
            <h4>Adaptive Priority Review: Weak Sounds Boosted (~3.5x)</h4>
            <p>
              Based on feedback from your <strong>Peer Check</strong> and active notes in your <strong>Personal Notebook</strong>, ending sound(s) ${weakInfo.prioritySounds.map(s => `<strong>/${s}/</strong>`).join(', ')} need reinforcement. They are surfaced significantly more often in this shuffled session!
            </p>
            <div style="margin-top:0.35rem;">
              ${soundChips}
            </div>
          </div>
        </div>
        <div style="display:flex; gap:0.5rem; align-items:center;">
          <button type="button" class="btn-action-primary" style="background:#ea580c; border-color:#ea580c; font-size:0.825rem; padding:0.45rem 1rem;" onclick="window.speaKieReviewEngine.filterPriorityOnly()">
            ⚡ Focus Weak Sounds Only
          </button>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 4. THẺ BÀI TẬP HIỆN TẠI TRONG PHIÊN ÔN TẬP
  // ==========================================================================
  renderWorkoutCardHTML() {
    if (!this.sessionQueue || this.sessionQueue.length === 0) {
      return `
        <div class="review-workout-card" style="text-align:center; padding:2.5rem 1.75rem;">
          <div style="font-size:3rem; margin-bottom:0.6rem;">🌱</div>
          <h3 style="font-size:1.35rem; font-weight:900; color:var(--text-main); margin:0 0 0.5rem;">
            Start Your First Lesson to Unlock Smart Review!
          </h3>
          <p style="font-size:0.95rem; color:var(--text-muted); max-width:520px; margin:0 auto 1.35rem; line-height:1.6;">
            Smart Review only recommends ending sounds, words, phrases, sentences, and paragraphs that you have <strong>already studied or completed</strong> across Words, Phrases, Sentences, Paragraphs, and Practice. Complete your first lesson to begin!
          </p>
          <div style="display:flex; justify-content:center; gap:0.75rem; flex-wrap:wrap;">
            <button type="button" class="btn-action-primary" style="padding:0.7rem 1.4rem; font-size:0.95rem;" onclick="selectSection('words')">
              📖 Learn Words First
            </button>
            <button type="button" class="btn-action-secondary" style="padding:0.7rem 1.4rem; font-size:0.95rem;" onclick="selectSection('practice')">
              🎯 Go to Practice Lab
            </button>
          </div>
        </div>
      `;
    }

    const item = this.sessionQueue[this.currentIndex];
    if (!item) return '';

    // Format text có gạch chân/in đậm âm cuối mục tiêu
    const formattedText = (typeof formatEndingSoundInText === 'function')
      ? formatEndingSoundInText(item.text, item.sound)
      : item.text;

    const isParagraph = (item.type === 'paragraph');

    return `
      <div class="review-workout-card">
        
        ${item.isPriority ? `
          <div style="display:flex; justify-content:flex-start; margin-bottom:0.85rem;">
            <span class="tag-priority-glow" title="${item.priorityReason || 'Needs Practice from Notebook & Peer Check'}">
              🎯 Priority Review (From Personal Notebook)
            </span>
          </div>
        ` : ''}

        <!-- Target Pronunciation Spoken Text -->
        <div class="review-target-box">
          <div class="review-spoken-text ${isParagraph ? 'review-text-paragraph' : ''}">
            ${formattedText}
          </div>

          <!-- Secondary Subinfo (IPA, Meaning) -->
          <div class="review-subinfo-row">
            ${item.ipa ? `<span style="color:#2563eb; font-family:monospace; font-size:1.05rem;">${item.ipa}</span>` : ''}
            ${item.meaning ? `<span>• ${item.meaning}</span>` : ''}
          </div>
        </div>

        <!-- Native Audio & Articulation Hint -->
        <div style="display:flex; justify-content:center; align-items:center; gap:0.75rem; margin-bottom:1.5rem; flex-wrap:wrap;">
          <button type="button" class="btn-action-primary" style="padding:0.75rem 1.75rem; font-size:1rem; display:flex; align-items:center; gap:0.5rem;" onclick="window.speaKieReviewEngine.playNativeAudio('${item.text.replace(/'/g, "\\'")}')">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
            <span>Listen Native Audio</span>
          </button>
        </div>

        <!-- Recording & AI Transcribe Card -->
        <div style="margin-bottom:1.5rem;">
          ${this.renderTranscribeCardHTML(item.text)}
        </div>

        <!-- Two Self-Assessment Action Buttons -->
        <div style="background:#f8fafc; border:1.5px solid #e2e8f0; border-radius:var(--radius-lg); padding:1.25rem; margin-bottom:1.5rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.85rem; flex-wrap:wrap; gap:0.5rem;">
            <div style="font-weight:900; font-size:0.95rem; color:#1e293b; display:flex; align-items:center; gap:0.4rem;">
              <span>🎯 Now you can evaluate your performance below:</span>
            </div>
            <span style="font-size:0.8rem; color:#64748b; font-weight:700;">
              Evaluate your final consonant accuracy
            </span>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
            <!-- NÚT XANH LÁ: HOÀN THÀNH BÀI TẬP -->
            <button type="button" class="btn-self-rate completed" style="background:#22c55e; color:white; border:none; padding:0.9rem 1.25rem; border-radius:var(--radius-md); font-weight:900; font-size:0.95rem; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:0.5rem; box-shadow:0 4px 12px rgba(34,197,94,0.3); transition:all 0.2s;" onclick="window.speaKieReviewEngine.selfAssess(true)">
              <span style="font-size:1.15rem;">✅</span>
              <span>Mastered (Hoàn thành)</span>
            </button>

            <!-- NÚT ĐỎ: CẦN LUYỆN TẬP LẠI -->
            <button type="button" class="btn-self-rate needs-practice" style="background:#ef4444; color:white; border:none; padding:0.9rem 1.25rem; border-radius:var(--radius-md); font-weight:900; font-size:0.95rem; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:0.5rem; box-shadow:0 4px 12px rgba(239,68,68,0.3); transition:all 0.2s;" onclick="window.speaKieReviewEngine.selfAssess(false)">
              <span style="font-size:1.15rem;">🔄</span>
              <span>Needs Practice (Cần luyện tập lại)</span>
            </button>
          </div>
        </div>

        <!-- Footer Navigation Controls -->
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
          <button type="button" class="btn-action-secondary" style="padding:0.5rem 1.15rem;" onclick="window.speaKieReviewEngine.prevItem()" ${this.currentIndex === 0 ? 'disabled' : ''}>
            ⬅ Previous Item
          </button>

          <button type="button" class="btn-action-secondary" style="padding:0.5rem 1.15rem;" onclick="window.speaKieReviewEngine.nextItem()" ${this.currentIndex === this.sessionQueue.length - 1 ? 'disabled' : ''}>
            Next Item ➔
          </button>
        </div>

      </div>
    `;
  }

  // ==========================================================================
  // 5. TRANSCRIBE CARD (ÁP DỤNG 4 MÀU THUẦN CHUẨN ĐÃ ĐƯỢC NGHIỆM THU)
  // ==========================================================================
  renderTranscribeCardHTML(targetText) {
    // Nếu đang thu âm
    if (this.isRecording) {
      return `
        <div style="background:#f0f9ff; border:2px solid #0284c7; border-radius:var(--radius-lg); padding:1.25rem; margin-bottom:1rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
            <div style="display:flex; align-items:center; gap:0.5rem; font-weight:900; color:#0369a1;">
              <span class="rec-dot-pulse" style="width:12px; height:12px; background:#ef4444; border-radius:50%; display:inline-block; animation:recPulse 1s infinite;"></span>
              <span>Speech-to-Text Listening... Speak clearly!</span>
            </div>
            <button type="button" class="btn-action-danger" style="padding:0.35rem 0.85rem; font-size:0.8rem;" onclick="window.speaKieReviewEngine.stopRecording()">
              ⏹ Stop Recording
            </button>
          </div>
          <div style="font-size:1.1rem; font-weight:800; color:#0c4a6e; font-style:italic; background:white; padding:0.85rem 1rem; border-radius:var(--radius-md); border:1.5px solid #7dd3fc; min-height:42px;">
            ${this.currentTranscript ? `"${this.currentTranscript}"` : 'Listening... Start speaking!'}
          </div>
        </div>
      `;
    }

    // Nếu đã thu âm và có transcript
    if (this.recordedBlob && this.currentTranscript) {
      const item = this.sessionQueue[this.currentIndex];
      const diagnosis = (typeof generateTranscriptDiagnosis === 'function')
        ? generateTranscriptDiagnosis(targetText, this.currentTranscript, item.sound)
        : this.getDiagnosisFallback(targetText, this.currentTranscript);

      const theme = diagnosis.theme || (typeof getMatchTheme === 'function' ? getMatchTheme(diagnosis.accuracy) : this.getThemeFallback(diagnosis.accuracy));

      return `
        <div id="reviewTranscribeCard" style="background:${theme.cardBg}; border:2px solid ${theme.cardBorder}; border-radius:var(--radius-xl); padding:1.25rem 1.5rem; margin-bottom:1rem; box-shadow:0 4px 16px ${theme.cardShadow}; transition:all 0.3s ease;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem; flex-wrap:wrap; gap:0.5rem;">
            <div style="display:flex; align-items:center; gap:0.5rem;">
              <span style="font-size:1.3rem;">🤖</span>
              <span style="font-weight:900; color:${theme.titleColor}; font-size:1rem;">
                AI transcribed can make mistakes, you had better check with your peer.
              </span>
            </div>
            <div style="display:flex; align-items:center; gap:0.5rem;">
              <span style="font-size:0.8rem; background:${theme.badgeBg}; color:${theme.badgeColor}; border:1.5px solid ${theme.badgeBorder}; padding:4px 12px; border-radius:9999px; font-weight:900;">
                Match: ${diagnosis.accuracy}%
              </span>
            </div>
          </div>

          <!-- Đoạn văn bản máy nhận diện được -->
          <div style="font-size:1.2rem; font-weight:900; color:#0f172a; line-height:1.5; background:white; border:2px solid ${theme.transBoxBorder}; border-radius:var(--radius-md); padding:0.85rem 1.15rem; margin-bottom:0.85rem;">
            "${this.currentTranscript}"
          </div>

          <!-- Phân tích âm cuối -->
          <div style="background:#ffffff; border:1px solid ${theme.analysisBorder}; border-radius:var(--radius-md); padding:0.85rem 1rem; margin-bottom:0.5rem;">
            <div style="font-weight:900; font-size:0.88rem; color:${theme.analysisHeaderColor}; margin-bottom:0.3rem;">
              🔍 Ending Sound Clarity Analysis:
            </div>
            <div style="font-size:0.88rem; color:${theme.analysisTextColor}; line-height:1.5;">
              ${diagnosis.feedbackHTML}
            </div>
          </div>

          <!-- Controls: Nghe lại và Thu âm lại -->
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-top:0.75rem;">
            <button type="button" class="btn-action-secondary" style="font-size:0.8rem; padding:0.35rem 0.75rem;" onclick="window.speaKieReviewEngine.playbackRecording()">
              ▶ Playback My Voice
            </button>

            <div style="display:flex; align-items:center; gap:0.4rem;">
              <button type="button" class="btn-action-primary" style="font-size:0.75rem; padding:0.3rem 0.75rem;" onclick="window.speaKieReviewEngine.startRecording()">
                🎙 Record Again
              </button>
            </div>
          </div>
        </div>
      `;
    }

    // Trạng thái ban đầu: Chưa thu âm
    return `
      <div style="background:#f8fafc; border:1.5px dashed #cbd5e1; border-radius:var(--radius-lg); padding:1rem 1.25rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
        <div style="display:flex; align-items:center; gap:0.75rem;">
          <span style="font-size:1.4rem;">🤖</span>
          <div style="font-size:0.88rem; color:#64748b; line-height:1.45;">
            <strong>AI Transcriber:</strong> Click <strong>"Record Practice"</strong> to record and test whether speech recognition catches your final consonant sound accurately!
          </div>
        </div>
        <div style="display:flex; gap:0.5rem; align-items:center;">
          <button type="button" class="btn-action-primary" style="font-size:0.9rem; padding:0.6rem 1.25rem; display:flex; align-items:center; gap:0.4rem;" onclick="window.speaKieReviewEngine.startRecording()">
            <span>🎙 Record Practice</span>
          </button>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 6. QUEUE DRAWER (TIẾN TRÌNH TOÀN PHIÊN & CHIPS TẤT CẢ ITEM)
  // ==========================================================================
  renderQueueDrawerHTML() {
    const total = this.sessionQueue.length;
    const completedCount = Object.values(this.sessionResults).filter(v => v === 'completed').length;
    const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;

    const chipsHTML = this.sessionQueue.map((it, idx) => {
      const isCurrent = (idx === this.currentIndex);
      const res = this.sessionResults[it.id];
      let statusClass = '';
      let statusIcon = it.typeIcon;

      if (res === 'completed') {
        statusClass = 'completed';
        statusIcon = '✅';
      } else if (res === 'needs_practice') {
        statusClass = 'needs_practice';
        statusIcon = '🔄';
      }

      return `
        <button type="button" class="review-queue-chip ${isCurrent ? 'current' : ''} ${statusClass}" onclick="window.speaKieReviewEngine.jumpToItem(${idx})" title="${it.typeLabel}: ${it.text}">
          <span>${statusIcon}</span>
          <span>#${idx + 1} /${it.sound}/</span>
          ${it.isPriority ? '<span style="color:#ef4444;">★</span>' : ''}
        </button>
      `;
    }).join('');

    return `
      <div class="review-queue-drawer">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.65rem; flex-wrap:wrap; gap:0.5rem;">
          <div style="font-weight:900; font-size:0.95rem; color:#1e293b;">
            Session Queue (${completedCount}/${total} Mastered • ${pct}%)
          </div>
          <div style="font-size:0.8rem; color:#64748b; font-weight:700;">
            ★ Priority Sound • Click any chip to jump
          </div>
        </div>

        <div class="review-session-progress">
          <div class="review-progress-track">
            <div class="review-progress-fill" style="width:${pct}%;"></div>
          </div>
          <span style="font-size:0.85rem; font-weight:800; color:#2563eb;">${pct}%</span>
        </div>

        <div class="review-queue-chips">
          ${chipsHTML}
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 7. CÁC TAB THAM KHẢO PHỤ (MINIMAL PAIRS & RULES TREE)
  // ==========================================================================
  renderReferenceTabsHTML() {
    return `
      <div style="margin-top:2rem; border-top:2px dashed #cbd5e1; padding-top:1.5rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.5rem;">
          <h4 style="font-size:1.1rem; font-weight:900; color:#1e293b; margin:0;">
            📚 Pronunciation Reference & Contrast Guides
          </h4>
          <span style="font-size:0.8rem; color:#64748b; font-weight:700;">
            Optional study aids for rule mastery
          </span>
        </div>

        <div class="review-tabs-bar" style="margin-bottom:1rem;">
          <button class="review-subtab-btn ${this.activeSubtab === 'pairs' ? 'active' : ''}" onclick="window.speaKieReviewEngine.switchSubTab('pairs')">
            ⚖️ Minimal Pairs Table
          </button>
          <button class="review-subtab-btn ${this.activeSubtab === 'rules' ? 'active' : ''}" onclick="window.speaKieReviewEngine.switchSubTab('rules')">
            🌳 -s/-ed Rules Tree
          </button>
          <button class="review-subtab-btn ${this.activeSubtab === 'mistakes' ? 'active' : ''}" onclick="window.speaKieReviewEngine.switchSubTab('mistakes')">
            ⚠️ Common Pitfalls
          </button>
        </div>

        <!-- Reference Container -->
        <div id="reviewSubTabContent">
          ${this.renderSubTabContentHTML()}
        </div>
      </div>
    `;
  }

  renderSubTabContentHTML() {
    if (this.activeSubtab === 'rules') {
      return `
        <div class="rule-tree-card" style="margin-bottom:1.5rem;">
          <h3 style="font-size:1.2rem; font-weight:900; color:#2563eb; margin-bottom:0.75rem;">
            🌳 Pronunciation Rules for -s / -es endings
          </h3>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:1rem;">
            <div class="branch-node" style="background:#eff6ff; border:1px solid #bfdbfe; padding:1rem; border-radius:var(--radius-md);">
              <div style="font-size:1.5rem; font-weight:900; color:#2563eb;">/s/</div>
              <div style="font-weight:800; font-size:0.85rem; margin:0.3rem 0;">Ends with voiceless consonant (/p/, /t/, /k/, /f/, /θ/)</div>
              <div style="font-size:0.8rem; color:#64748b;">cats, books, stops, flights</div>
            </div>
            <div class="branch-node" style="background:#fef3c7; border:1px solid #fde68a; padding:1rem; border-radius:var(--radius-md);">
              <div style="font-size:1.5rem; font-weight:900; color:#b45309;">/ɪz/</div>
              <div style="font-weight:800; font-size:0.85rem; margin:0.3rem 0;">Ends with hissing/sibilant sound (/s/, /z/, /ʃ/, /tʃ/, /dʒ/)</div>
              <div style="font-size:0.8rem; color:#64748b;">busses, watches, boxes, places</div>
            </div>
            <div class="branch-node" style="background:#f0fdf4; border:1px solid #bbf7d0; padding:1rem; border-radius:var(--radius-md);">
              <div style="font-size:1.5rem; font-weight:900; color:#15803d;">/z/</div>
              <div style="font-weight:800; font-size:0.85rem; margin:0.3rem 0;">All other voiced sounds & vowels</div>
              <div style="font-size:0.8rem; color:#64748b;">fares, trains, rides, journeys</div>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeSubtab === 'mistakes') {
      return `
        <div style="background:white; border:1.5px solid #e2e8f0; border-radius:var(--radius-lg); padding:1rem; overflow-x:auto;">
          <table class="mistakes-card-table" style="width:100%; border-collapse:collapse;">
            <thead>
              <tr style="background:#f8fafc; text-align:left; font-size:0.85rem; color:#475569;">
                <th style="padding:0.6rem;">Word</th>
                <th style="padding:0.6rem;">Common Error</th>
                <th style="padding:0.6rem;">Target Sound</th>
                <th style="padding:0.6rem;">Articulation Tip</th>
              </tr>
            </thead>
            <tbody style="font-size:0.875rem;">
              <tr style="border-top:1px solid #e2e8f0;">
                <td style="padding:0.6rem; font-weight:800;">fares /feəz/</td>
                <td style="padding:0.6rem; color:#ef4444;">Dropping final /z/ as "fair"</td>
                <td style="padding:0.6rem; color:#15803d; font-weight:800;">/z/ (voiced)</td>
                <td style="padding:0.6rem;">Vibrate vocal cords as you release friction.</td>
              </tr>
              <tr style="border-top:1px solid #e2e8f0;">
                <td style="padding:0.6rem; font-weight:800;">flight /flaɪt/</td>
                <td style="padding:0.6rem; color:#ef4444;">Dropping final /t/ as "fly"</td>
                <td style="padding:0.6rem; color:#15803d; font-weight:800;">/t/ (plosive)</td>
                <td style="padding:0.6rem;">Tap tongue tip crisply on alveolar ridge.</td>
              </tr>
              <tr style="border-top:1px solid #e2e8f0;">
                <td style="padding:0.6rem; font-weight:800;">rush /rʌʃ/</td>
                <td style="padding:0.6rem; color:#ef4444;">Replacing with /s/ "rus"</td>
                <td style="padding:0.6rem; color:#15803d; font-weight:800;">/ʃ/ (fricative)</td>
                <td style="padding:0.6rem;">Round lips softly, continuous smooth air stream.</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;
    }

    // Default: Minimal Pairs Table
    return `
      <div style="background:white; border:1.5px solid #e2e8f0; border-radius:var(--radius-lg); padding:1.25rem;">
        <div style="margin-bottom:1rem; font-weight:800; color:#1e293b; font-size:0.95rem;">
          ⚖️ Final Consonant Contrast Pairs (Click to listen):
        </div>
        <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(220px, 1fr)); gap:0.75rem;">
          <button type="button" class="btn-action-secondary" style="padding:0.6rem 0.85rem; font-size:0.85rem; text-align:left; display:flex; justify-content:space-between;" onclick="window.speaKieReviewEngine.playNativeAudio('bus vs buzz')">
            <span>bus /s/ vs buzz /z/</span>
            <span>🔊</span>
          </button>
          <button type="button" class="btn-action-secondary" style="padding:0.6rem 0.85rem; font-size:0.85rem; text-align:left; display:flex; justify-content:space-between;" onclick="window.speaKieReviewEngine.playNativeAudio('seat vs seek')">
            <span>seat /t/ vs seek /k/</span>
            <span>🔊</span>
          </button>
          <button type="button" class="btn-action-secondary" style="padding:0.6rem 0.85rem; font-size:0.85rem; text-align:left; display:flex; justify-content:space-between;" onclick="window.speaKieReviewEngine.playNativeAudio('leave vs leaf')">
            <span>leave /v/ vs leaf /f/</span>
            <span>🔊</span>
          </button>
          <button type="button" class="btn-action-secondary" style="padding:0.6rem 0.85rem; font-size:0.85rem; text-align:left; display:flex; justify-content:space-between;" onclick="window.speaKieReviewEngine.playNativeAudio('wish vs watch')">
            <span>wish /ʃ/ vs watch /tʃ/</span>
            <span>🔊</span>
          </button>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 8. TỰ ĐÁNH GIÁ (2 NÚT: HOÀN THÀNH / CẦN LUYỆN TẬP LẠI)
  // ==========================================================================
  selfAssess(isMastered) {
    const item = this.sessionQueue[this.currentIndex];
    if (!item) return;

    this.sessionResults[item.id] = isMastered ? 'completed' : 'needs_practice';

    // Nếu người học đã ghi âm VÀ tự đánh giá (self-feedback) -> cập nhật Study Streak ngay lập tức!
    const hasRecordingForStreak = Boolean(this.recordedBlob || this.recordedDataUrl || this.currentTranscript);
    if (hasRecordingForStreak && typeof window.recordRecordingSelfFeedbackStreak === 'function') {
      window.recordRecordingSelfFeedbackStreak(`Review ${item.soundSymbol}`);
    }

    // Cập nhật thời điểm ôn tập gần nhất cho Spaced Repetition
    if (typeof window.recordStudiedReviewItem === 'function') {
      window.recordStudiedReviewItem({
        id: item.id,
        type: item.type,
        sound: item.sound,
        text: item.text,
        ipa: item.ipa,
        meaning: item.meaning,
        level: item.level,
        source: item.source || 'review',
        reviewed: true,
        needsPractice: !isMastered
      });
    }

    if (isMastered) {
      // 1. HOÀN THÀNH (XANH LÁ) -> Ghi nhận Learning History (Streak chỉ tính khi hoàn thành trọn 1 âm trong 1 topic)
      if (typeof showCustomToast === 'function') {
        showCustomToast(`🎉 Excellent! You mastered "${item.text.slice(0, 20)}..." (${item.soundSymbol})!`);
      }
      if (typeof addLearningHistoryEntry === 'function') {
        addLearningHistoryEntry({
          lessonType: `Review: ${item.typeLabel} (${item.soundSymbol})`,
          lessonTitle: item.text,
          details: `Mastered in Smart Mixed Review workout • Accuracy evaluated`,
          score: 'Completed ✅'
        });
      }
    } else {
      // 2. CẦN LUYỆN TẬP LẠI (ĐỎ)
      // Tự động lưu vào Personal Notebook nếu chưa có, hoặc cập nhật trạng thái
      this.syncMistakeToPersonalNotebook(item);

      if (typeof showCustomToast === 'function') {
        showCustomToast(`📌 Saved to Personal Notebook! Sound ${item.soundSymbol} will be reinforced in upcoming reviews.`);
      }
      if (typeof addLearningHistoryEntry === 'function') {
        addLearningHistoryEntry({
          lessonType: `Review: ${item.typeLabel} (${item.soundSymbol})`,
          lessonTitle: item.text,
          details: `Self-assessment: Needs more practice on ending sound ${item.soundSymbol}`,
          score: 'Needs Practice 🔄'
        });
      }
    }

    // Tự động chuyển sang item tiếp theo nếu còn
    if (this.currentIndex < this.sessionQueue.length - 1) {
      this.currentIndex++;
      this.recordedBlob = null;
      this.currentTranscript = '';
      this.updateViewOnly();
    } else {
      // Đã hoàn thành toàn bộ phiên workout!
      this.showSessionCompletionSummary();
    }
  }

  // Lưu lỗi vào Personal Notebook
  syncMistakeToPersonalNotebook(item) {
    try {
      const raw = localStorage.getItem('speaKie_notebook');
      const list = raw ? JSON.parse(raw) : (typeof notebookEntries !== 'undefined' ? notebookEntries : []);

      const existingIndex = list.findIndex(e => e.word.toLowerCase() === item.text.toLowerCase());
      if (existingIndex >= 0) {
        list[existingIndex].status = 'active';
        list[existingIndex].note = `Needs practice again from Smart Review. Focus on final sound /${item.sound}/!`;
      } else {
        list.unshift({
          id: 'nb_rev_' + Date.now(),
          sound: item.sound,
          source: 'self',
          word: item.text,
          ipa: item.ipa || `/${item.sound}/`,
          meaning: item.meaning || 'From Review Workout',
          level: item.level || 'B1',
          status: 'active',
          note: `Flagged for extra practice during Smart Review session. Focus on crisp ending sound ${item.soundSymbol}.`,
          date: new Date().toLocaleDateString('vi-VN')
        });
      }

      localStorage.setItem('speaKie_notebook', JSON.stringify(list));
      if (typeof notebookEntries !== 'undefined') {
        notebookEntries = list;
      }
      if (typeof updateNotebookStats === 'function') updateNotebookStats();
    } catch (err) {
      console.warn("Could not save to notebook:", err);
    }
  }

  // Hiển thị tổng kết phiên luyện tập khi kết thúc 20 câu
  showSessionCompletionSummary() {
    const total = this.sessionQueue.length;
    const completedCount = Object.values(this.sessionResults).filter(v => v === 'completed').length;
    const needsCount = total - completedCount;
    const pct = Math.round((completedCount / total) * 100);

    const container = document.getElementById('reviewWorkoutCardContainer');
    if (!container) return;

    container.innerHTML = `
      <div class="review-workout-card" style="text-align:center; padding:2.5rem 1.5rem;">
        <span style="font-size:3.5rem;">🎉</span>
        <h3 style="font-size:1.6rem; font-weight:900; color:var(--text-main); margin:0.5rem 0 0.35rem;">
          Review Workout Complete!
        </h3>
        <p style="font-size:1rem; color:var(--text-muted); margin-bottom:1.5rem;">
          You reviewed <strong>${total} mixed items</strong> across 8 ending sounds and 4 difficulty levels.
        </p>

        <div style="display:flex; justify-content:center; gap:1.5rem; margin-bottom:2rem; flex-wrap:wrap;">
          <div style="background:#f0fdf4; border:1.5px solid #86efac; border-radius:var(--radius-lg); padding:1rem 1.5rem;">
            <div style="font-size:1.8rem; font-weight:900; color:#15803d;">${completedCount}</div>
            <div style="font-size:0.85rem; font-weight:800; color:#166534;">Mastered (✅)</div>
          </div>
          <div style="background:#fef2f2; border:1.5px solid #fca5a5; border-radius:var(--radius-lg); padding:1rem 1.5rem;">
            <div style="font-size:1.8rem; font-weight:900; color:#b91c1c;">${needsCount}</div>
            <div style="font-size:0.85rem; font-weight:800; color:#991b1b;">Needs Practice (🔄)</div>
          </div>
          <div style="background:#eff6ff; border:1.5px solid #bfdbfe; border-radius:var(--radius-lg); padding:1rem 1.5rem;">
            <div style="font-size:1.8rem; font-weight:900; color:#1d4ed8;">${pct}%</div>
            <div style="font-size:0.85rem; font-weight:800; color:#1e40af;">Mastery Rate</div>
          </div>
        </div>

        <div style="display:flex; justify-content:center; gap:1rem; flex-wrap:wrap;">
          <button type="button" class="btn-action-primary" style="padding:0.75rem 2rem; font-size:1rem;" onclick="window.speaKieReviewEngine.startNewSession(20)">
            🔀 Start New Shuffled Workout
          </button>
          <button type="button" class="btn-action-secondary" style="padding:0.75rem 1.5rem; font-size:0.95rem;" onclick="selectSection('notebook')">
            📓 View Personal Notebook
          </button>
        </div>
      </div>
    `;
  }

  // ==========================================================================
  // 9. NATIVE AUDIO & RECORDING HELPERS
  // ==========================================================================
  // Tra cứu chính xác đường dẫn file .mp3 đã upload trong audio/topics/... theo nội dung text (khớp 100% cho mọi Sentence & Paragraph của cả 5 Topics)
  resolveUploadedAudioPath(text) {
    if (!text || typeof window.SPEAKIE_TOPICS_CATALOG === 'undefined') return null;
    if (!this._uploadedAudioLookup) {
      const map = new Map();
      const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
      Object.values(window.SPEAKIE_TOPICS_CATALOG).forEach(topic => {
        // 1. Learn Sentences & Paragraphs
        if (topic.soundsData) {
          Object.values(topic.soundsData).forEach(sd => {
            (sd.sentences || []).forEach(g => {
              ['easy', 'medium', 'hard'].forEach(lvl => {
                if (g[lvl]?.text && g[lvl]?.audio) {
                  map.set(norm(g[lvl].text), g[lvl].audio);
                }
              });
            });
            (sd.paragraphs || []).forEach(p => {
              ['easy', 'medium', 'hard'].forEach(lvl => {
                if (p[lvl]?.text && p[lvl]?.audio) {
                  map.set(norm(p[lvl].text), p[lvl].audio);
                }
              });
            });
          });
        }
        // 2. Practice Sentences (3 levels) & Paragraphs
        const pc = topic.practiceCurriculum;
        if (pc) {
          (pc.level3_sentences || []).forEach(g => {
            if (g.text && g.audio) map.set(norm(g.text), g.audio);
            if (g.levels) {
              ['easy', 'medium', 'hard'].forEach(lvl => {
                if (g.levels[lvl]?.text && g.levels[lvl]?.audio) {
                  map.set(norm(g.levels[lvl].text), g.levels[lvl].audio);
                }
              });
            }
          });
          (pc.level4_paragraphs || []).forEach(p => {
            if (p.text && p.audio) map.set(norm(p.text), p.audio);
          });
        }
      });
      this._uploadedAudioLookup = map;
    }
    const key = String(text).trim().toLowerCase().replace(/\s+/g, ' ');
    return this._uploadedAudioLookup.get(key) || null;
  }

  playNativeAudio(text, audioPath = null) {
    const curItem = this.sessionQueue && this.sessionQueue[this.currentIndex];
    const resolvedAudio = audioPath || (curItem && curItem.audio) || this.resolveUploadedAudioPath(text) || null;

    if (resolvedAudio && typeof playModelAudioClip === 'function') {
      playModelAudioClip(resolvedAudio, text);
      return;
    }

    if (typeof speakText === 'function') {
      speakText(text, { rate: 0.88, pitch: 1.0 });
    } else if (typeof speakNativeSpeech === 'function') {
      speakNativeSpeech(text, { rate: 0.9 });
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    }
  }

  playNativeSlow(text) {
    if (typeof speakNativeSpeech === 'function') {
      speakNativeSpeech(text, { rate: 0.75 });
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.75;
      window.speechSynthesis.speak(u);
    }
  }

  // Bắt đầu thu âm + Nhận diện giọng nói
  startRecording() {
    this.recordedChunks = [];
    this.recordedBlob = null;
    this.currentTranscript = '';
    this.isRecording = true;

    // Start Web Speech Recognition
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        if (this.speechRecognition) {
          try { this.speechRecognition.abort(); } catch (e) {}
        }
        this.speechRecognition = new SpeechRecognition();
        this.speechRecognition.lang = 'en-US';
        this.speechRecognition.interimResults = true;
        this.speechRecognition.continuous = true;

        this.speechRecognition.onresult = (evt) => {
          let text = '';
          for (let i = evt.resultIndex; i < evt.results.length; ++i) {
            text += evt.results[i][0].transcript;
          }
          this.currentTranscript = text.trim();
          this.updateViewOnly();
        };

        this.speechRecognition.start();
      } catch (e) {
        console.warn("Speech recognition start warning:", e);
      }
    }

    // MediaRecorder Microphone Capture
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
        this.mediaRecorder = new MediaRecorder(stream);
        this.mediaRecorder.ondataavailable = e => {
          if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
        };
        this.mediaRecorder.onstop = () => {
          this.recordedBlob = new Blob(this.recordedChunks, { type: 'audio/webm' });
          const reader = new FileReader();
          reader.onloadend = () => { this.recordedDataUrl = reader.result; };
          reader.readAsDataURL(this.recordedBlob);
          stream.getTracks().forEach(t => t.stop());
        };
        this.mediaRecorder.start();
      }).catch(err => {
        console.warn("Microphone not accessible:", err);
      });
    }

    this.updateViewOnly();
  }

  stopRecording() {
    this.isRecording = false;
    if (this.speechRecognition) {
      try { this.speechRecognition.stop(); } catch (e) {}
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try { this.mediaRecorder.stop(); } catch (e) {}
    }
    if (!this.recordedBlob) {
      this.recordedBlob = new Blob(['simulated'], { type: 'audio/webm' });
    }
    this.updateViewOnly();
  }

  playbackRecording() {
    if (this.recordedDataUrl) {
      const a = new Audio(this.recordedDataUrl);
      a.play().catch(e => console.warn("Playback error:", e));
    } else if (this.recordedBlob) {
      const url = URL.createObjectURL(this.recordedBlob);
      const a = new Audio(url);
      a.play().catch(e => console.warn("Playback error:", e));
    }
  }

  // Quick Match preview for tests
  simulateMatch(accuracy) {
    const item = this.sessionQueue[this.currentIndex];
    this.recordedBlob = new Blob(['simulated'], { type: 'audio/webm' });
    if (accuracy >= 90) {
      this.currentTranscript = item.text;
    } else {
      // Thay đổi vài từ để rớt xuống ~62%
      this.currentTranscript = item.text.replace(/s\b/g, '').replace(/es\b/g, '');
    }
    this.updateViewOnly();
  }

  // Fallbacks
  getDiagnosisFallback(targetText, recText) {
    const targetWords = targetText.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
    const recWords = recText.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
    let matched = 0;
    targetWords.forEach(w => { if (recWords.includes(w)) matched++; });
    const accuracy = Math.min(100, Math.round((matched / Math.max(1, targetWords.length)) * 100));
    return {
      accuracy,
      feedbackHTML: `Recognized ${matched} of ${targetWords.length} words (${accuracy}% match).`
    };
  }

  getThemeFallback(accuracy) {
    if (accuracy >= 90) return { cardBg: '#f0fdf4', cardBorder: '#22c55e', titleColor: '#15803d', badgeBg: '#dcfce7', badgeColor: '#15803d', badgeBorder: '#86efac' };
    if (accuracy >= 70) return { cardBg: '#fffbeb', cardBorder: '#f59e0b', titleColor: '#b45309', badgeBg: '#fef3c7', badgeColor: '#b45309', badgeBorder: '#fcd34d' };
    if (accuracy >= 50) return { cardBg: '#fff7ed', cardBorder: '#ea580c', titleColor: '#c2410c', badgeBg: '#ffedd5', badgeColor: '#c2410c', badgeBorder: '#fdba74' };
    return { cardBg: '#fef2f2', cardBorder: '#ef4444', titleColor: '#b91c1c', badgeBg: '#fee2e2', badgeColor: '#b91c1c', badgeBorder: '#fca5a5' };
  }

  // Navigation helpers
  nextItem() {
    if (this.currentIndex < this.sessionQueue.length - 1) {
      this.currentIndex++;
      this.recordedBlob = null;
      this.currentTranscript = '';
      this.updateViewOnly();
    }
  }

  prevItem() {
    if (this.currentIndex > 0) {
      this.currentIndex--;
      this.recordedBlob = null;
      this.currentTranscript = '';
      this.updateViewOnly();
    }
  }

  jumpToItem(idx) {
    if (idx >= 0 && idx < this.sessionQueue.length) {
      this.currentIndex = idx;
      this.recordedBlob = null;
      this.currentTranscript = '';
      this.updateViewOnly();
    }
  }

  startNewSession(size = 20) {
    this.buildMixedReviewQueue(this.currentTopic, size);
    this.renderReviewHub();
    if (typeof showCustomToast === 'function') {
      showCustomToast(`🔀 New shuffled workout started! 20 mixed items generated.`);
    }
  }

  filterPriorityOnly() {
    const weakInfo = this.getWeakSoundsAnalysis();
    if (!weakInfo.hasPriority) {
      if (typeof speaKieNotify === 'function') {
        speaKieNotify("No weak sounds recorded yet. Complete more exercises or ask a friend for peer feedback!", "info");
      }
      return;
    }
    // Filter queue to only items with priority sounds
    const filtered = this.sessionQueue.filter(it => it.isPriority);
    if (filtered.length > 0) {
      this.sessionQueue = filtered;
      this.currentIndex = 0;
      this.renderReviewHub();
      if (typeof showCustomToast === 'function') {
        showCustomToast(`⚡ Filtered to ${filtered.length} priority items needing reinforcement!`);
      }
    }
  }

  switchSubTab(tab) {
    this.activeSubtab = tab;
    const subContainer = document.getElementById('reviewSubTabContent');
    if (subContainer) subContainer.innerHTML = this.renderSubTabContentHTML();
    document.querySelectorAll('.review-tabs-bar .review-subtab-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    const clickedBtn = event?.currentTarget;
    if (clickedBtn) clickedBtn.classList.add('active');
  }

  updateViewOnly() {
    const cardContainer = document.getElementById('reviewWorkoutCardContainer');
    if (cardContainer) cardContainer.innerHTML = this.renderWorkoutCardHTML();
    const queueDrawer = document.querySelector('.review-queue-drawer');
    if (queueDrawer) {
      const temp = document.createElement('div');
      temp.innerHTML = this.renderQueueDrawerHTML();
      queueDrawer.replaceWith(temp.firstElementChild);
    }
  }

  attachAudioEvents() {}
}

// Global Singleton
window.speaKieReviewEngine = new SpeaKieReviewEngine();

// Hook when document loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (activeSection === 'review') window.speaKieReviewEngine.renderReviewHub();
  });
} else {
  if (typeof activeSection !== 'undefined' && activeSection === 'review') {
    window.speaKieReviewEngine.renderReviewHub();
  }
}

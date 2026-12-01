/**
 * SPEAKIE - PRACTICE LAB CONTROLLER (THEO FILE PDF PRACTICE BÀI TẬP)
 * Chủ đề: TRAVEL & TOURISM (DU LỊCH & KHÁM PHÁ)
 * 
 * Cấu trúc: 
 * - Mỗi bài tập nhỏ là một âm trong cùng 1 topic (8 âm: /z/, /s/, /t/, /v/, /k/, /dʒ/, /l/, /ʃ/)
 * - Trong mỗi bài tập âm, người học luyện tuần tự theo thứ tự:
 *   1. Words: CẤP ĐỘ 1: 10 Từ đơn (Single Words — B1–C1)
 *   2. Phrases: CẤP ĐỘ 2: 10 Phrasal Verbs & Collocations
 *   3. Sentences: CẤP ĐỘ 3: 5 Câu thực hành (Practice Sentences)
 *   4. Paragraphs: CẤP ĐỘ 4: 1 Đoạn văn thực hành ngữ cảnh (Contextual Paragraph)
 * 
 * Tự Đánh Giá (2 nút):
 * - Nút Xanh lá: Hoàn thành bài học (✅)
 * - Nút Đỏ: Cần luyện tập lại (🔄)
 * 
 * TÍNH NĂNG AI AUDIO TRANSCRIBER:
 * - Tự động nhận diện giọng nói khi người học thu âm (Speech-to-Text).
 * - Hiển thị chính xác máy nghe ra được câu từ gì.
 * - So sánh và cảnh báo xem âm cuối mục tiêu máy có bắt được trọn vẹn hay bị nuốt âm (sound dropping).
 * - Tự động lưu bản thu + transcript về Hòm thư Peer Check cho Sentences và Paragraphs!
 */

// Thông tin 8 âm cuối chuẩn xác theo file PDF
const SOUND_METADATA = {
  'z': { symbol: '/z/', title: '1. Ending Sound /z/ — Voiced Alveolar Fricative', type: 'Voiced', desc: 'Vibrate vocal cords during pronunciation' },
  's': { symbol: '/s/', title: '2. Ending Sound /s/ — Voiceless Alveolar Fricative', type: 'Voiceless', desc: 'Continuous friction airflow through teeth' },
  't': { symbol: '/t/', title: '3. Ending Sound /t/ — Voiceless Alveolar Plosive', type: 'Voiceless', desc: 'Crisp air release against upper palate' },
  'v': { symbol: '/v/', title: '4. Ending Sound /v/ — Voiced Labiodental Fricative', type: 'Voiced', desc: 'Upper teeth touch lower lip with vocal vibration' },
  'k': { symbol: '/k/', title: '5. Ending Sound /k/ — Voiceless Velar Plosive', type: 'Voiceless', desc: 'Crisp air release from back of throat' },
  'dʒ': { symbol: '/dʒ/', title: '6. Ending Sound /dʒ/ — Voiced Post-Alveolar Affricate', type: 'Voiced', desc: 'Rounded lips, stop & release with vocal vibration' },
  'l': { symbol: '/l/', title: '7. Ending Sound /l/ — Alveolar Lateral Approximant', type: 'Dark L', desc: 'Raise tongue tip to touch upper alveolar ridge' },
  'ʃ': { symbol: '/ʃ/', title: '8. Ending Sound /ʃ/ — Voiceless Post-Alveolar Fricative', type: 'Voiceless', desc: 'Slightly flared lips, smooth airflow stream' }
};

// State hiện tại của Practice Lab
let currentPracticeSound = 'z'; // 'z', 's', 't', 'v', 'k', 'dʒ', 'l', 'ʃ'
let currentPracticeStep = 'words'; // 'words', 'phrases', 'sentences', 'paragraphs'
let currentPracticeStepIndex = 0;
let currentPracticeSentenceLevel = 'easy'; // 'easy', 'medium', 'hard'

function setPracticeSentenceLevel(lvl) {
  currentPracticeSentenceLevel = lvl;
  practiceRecordedBlob = null;
  practiceRecordedDataUrl = null;
  practiceCurrentTranscript = '';
  renderCurrentPracticeCard();
}
window.setPracticeSentenceLevel = setPracticeSentenceLevel;

let practiceRecordedBlob = null;
let practiceRecordedDataUrl = null;
let practiceMediaRecorder = null;
let practiceRecordedChunks = [];
let isPracticeRecording = false;

// Audio Transcriber State
let practiceSpeechRecognition = null;
let practiceCurrentTranscript = '';

// Đọc tiến độ từ localStorage
function getPracticeProgress() {
  try {
    return JSON.parse(localStorage.getItem('speaKie_practice_progress') || '{}');
  } catch (e) {
    return {};
  }
}

function savePracticeItemProgress(itemId, status) {
  const prog = getPracticeProgress();
  prog[itemId] = {
    status: status, // 'completed' or 'needs_practice'
    updatedAt: new Date().toISOString()
  };
  localStorage.setItem('speaKie_practice_progress', JSON.stringify(prog));
}

// Lấy danh sách item cho bước và âm hiện tại
function getCurrentStepItems() {
  if (typeof TRAVEL_PRACTICE_CURRICULUM === 'undefined') return [];
  const keyMap = {
    words: 'level1_words',
    phrases: 'level2_phrases',
    sentences: 'level3_sentences',
    paragraphs: 'level4_paragraphs'
  };
  const list = TRAVEL_PRACTICE_CURRICULUM[keyMap[currentPracticeStep]] || [];
  return list.filter(it => it.sound === currentPracticeSound);
}

// Khởi tạo or vẽ lại toàn bộ Practice Lab
function renderPracticeLab() {
  renderPracticeSoundPills();
  renderPracticeLevelTabs();
  renderCurrentPracticeCard();
  renderPracticeItemBank();
}

// 1. THANH CHỌN 8 ÂM CUỐI (MỖI BÀI TẬP NHỎ LÀ MỖI ÂM TRONG TOPIC DU LỊCH)
function renderPracticeSoundPills() {
  const container = document.getElementById('practiceSoundFilterBar');
  if (!container) return;

  const soundKeys = ['z', 's', 't', 'v', 'k', 'dʒ', 'l', 'ʃ'];
  const prog = getPracticeProgress();

  container.innerHTML = soundKeys.map((sKey) => {
    const sMeta = SOUND_METADATA[sKey];
    const isActive = sKey === currentPracticeSound;

    // Đếm số item hoàn thành của âm này
    const wordsList = (TRAVEL_PRACTICE_CURRICULUM?.level1_words || []).filter(it => it.sound === sKey);
    const phrasesList = (TRAVEL_PRACTICE_CURRICULUM?.level2_phrases || []).filter(it => it.sound === sKey);
    const sentList = (TRAVEL_PRACTICE_CURRICULUM?.level3_sentences || []).filter(it => it.sound === sKey);
    const paraList = (TRAVEL_PRACTICE_CURRICULUM?.level4_paragraphs || []).filter(it => it.sound === sKey);
    const totalCount = wordsList.length + phrasesList.length + sentList.length + paraList.length;

    let completedCount = 0;
    wordsList.forEach((it, idx) => { if (prog[`practice_${sKey}_words_${it.index || idx}`]?.status === 'completed') completedCount++; });
    phrasesList.forEach((it, idx) => { if (prog[`practice_${sKey}_phrases_${it.index || idx}`]?.status === 'completed') completedCount++; });
    sentList.forEach((it, idx) => { if (prog[`practice_${sKey}_sentences_${it.index || idx}`]?.status === 'completed') completedCount++; });
    paraList.forEach((it, idx) => { if (prog[`practice_${sKey}_paragraphs_${it.index || idx}`]?.status === 'completed') completedCount++; });

    const isAllDone = totalCount > 0 && completedCount === totalCount;

    return `
      <button class="sound-pill-btn ${isActive ? 'active' : ''}" onclick="selectPracticeSound('${sKey}')"
              style="padding:0.5rem 1rem; border-radius:var(--radius-full); font-weight:800; font-size:0.9rem; border:2px solid ${isActive ? '#2563eb' : '#cbd5e1'}; background:${isActive ? 'linear-gradient(135deg, #2563eb, #1d4ed8)' : 'white'}; color:${isActive ? 'white' : '#1e293b'}; cursor:pointer; display:flex; align-items:center; gap:0.4rem; box-shadow:${isActive ? '0 4px 12px rgba(37,99,235,0.25)' : 'none'}; transition:all 0.2s;">
        <span style="font-size:1.05rem;">${sMeta.symbol}</span>
        <span style="font-size:0.75rem; opacity:0.85;">(${completedCount}/${totalCount})</span>
        ${isAllDone ? '<span style="color:#4ade80;">✓</span>' : ''}
      </button>
    `;
  }).join('');

  // Cập nhật nhãn phụ
  const summaryBadge = document.getElementById('practiceSoundSummaryBadge');
  if (summaryBadge) {
    const cur = SOUND_METADATA[currentPracticeSound];
    summaryBadge.textContent = `${cur.title} (${cur.type})`;
  }
}

function selectPracticeSound(sKey) {
  currentPracticeSound = sKey;
  currentPracticeStep = 'words';
  currentPracticeStepIndex = 0;
  practiceRecordedBlob = null;
  practiceRecordedDataUrl = null;
  practiceCurrentTranscript = '';
  renderPracticeSoundPills();
  renderPracticeLevelTabs();
  renderCurrentPracticeCard();
  renderPracticeItemBank();
}

// 2. TRÌNH TỰ 4 CẤP ĐỘ: WORDS -> PHRASES -> SENTENCES -> PARAGRAPHS
function renderPracticeLevelTabs() {
  const container = document.getElementById('practiceLevelTabs');
  if (!container) return;

  const sKey = currentPracticeSound;
  const prog = getPracticeProgress();

  const steps = [
    { key: 'words', num: '1', label: 'Words (10 Words)', icon: '🔤', desc: 'B1 – C1 Single Words' },
    { key: 'phrases', num: '2', label: 'Phrases (10 Phrases)', icon: '🔗', desc: 'Phrasal Verbs & Collocations' },
    { key: 'sentences', num: '3', label: 'Sentences (5 Sentences)', icon: '📝', desc: 'Practice Sentences' },
    { key: 'paragraphs', num: '4', label: 'Paragraphs (1 Paragraph)', icon: '📖', desc: 'Contextual Paragraph' }
  ];

  container.innerHTML = steps.map((st) => {
    const isActive = st.key === currentPracticeStep;
    const items = (TRAVEL_PRACTICE_CURRICULUM?.[st.key === 'words' ? 'level1_words' : (st.key === 'phrases' ? 'level2_phrases' : (st.key === 'sentences' ? 'level3_sentences' : 'level4_paragraphs'))] || []).filter(it => it.sound === sKey);
    
    let completedCount = 0;
    items.forEach((it, idx) => {
      const id = `practice_${sKey}_${st.key}_${it.index || idx}`;
      if (prog[id]?.status === 'completed') completedCount++;
    });

    const isStepDone = items.length > 0 && completedCount === items.length;

    return `
      <button class="tab-pill-btn ${isActive ? 'active' : ''}" onclick="selectPracticeStep('${st.key}')" 
              style="display:flex; align-items:center; gap:0.6rem; padding:0.65rem 1.15rem; border-radius:var(--radius-lg); border:1.5px solid ${isActive ? '#2563eb' : '#e2e8f0'}; background:${isActive ? '#eff6ff' : 'white'}; cursor:pointer; transition:all 0.2s;">
        <span style="display:flex; align-items:center; justify-content:center; width:26px; height:26px; border-radius:50%; background:${isActive ? '#2563eb' : '#e2e8f0'}; color:${isActive ? 'white' : '#64748b'}; font-weight:900; font-size:0.8rem;">
          ${isStepDone ? '✓' : st.num}
        </span>
        <div style="text-align:left;">
          <div style="font-weight:900; font-size:0.925rem; color:${isActive ? '#1d4ed8' : '#1e293b'};">${st.label}</div>
          <div style="font-size:0.75rem; color:${isActive ? '#2563eb' : '#64748b'}; font-weight:700;">${completedCount}/${items.length} completed</div>
        </div>
      </button>
    `;
  }).join('');
}

function selectPracticeStep(stepKey) {
  currentPracticeStep = stepKey;
  currentPracticeStepIndex = 0;
  practiceRecordedBlob = null;
  practiceRecordedDataUrl = null;
  practiceCurrentTranscript = '';
  renderPracticeLevelTabs();
  renderCurrentPracticeCard();
  renderPracticeItemBank();
}

// 3. THẺ LUYỆN TẬP CHÍNH (CURRENT PRACTICE CARD)
function renderCurrentPracticeCard() {
  const card = document.getElementById('practiceItemDisplayCard');
  if (!card) return;

  const items = getCurrentStepItems();
  if (items.length === 0) {
    card.innerHTML = `<div style="text-align:center; padding:2rem; color:#64748b;">No practice data found for this section.</div>`;
    return;
  }

  if (currentPracticeStepIndex >= items.length) currentPracticeStepIndex = 0;
  if (currentPracticeStepIndex < 0) currentPracticeStepIndex = items.length - 1;

  const item = items[currentPracticeStepIndex];
  const sMeta = SOUND_METADATA[currentPracticeSound] || { symbol: `/${currentPracticeSound}/`, title: `Sound /${currentPracticeSound}/` };
  const itemId = `practice_${currentPracticeSound}_${currentPracticeStep}_${item.index || currentPracticeStepIndex}`;
  const prog = getPracticeProgress();
  const currentStatus = prog[itemId]?.status;
  const activeTopicTitle = (typeof TRAVEL_PRACTICE_CURRICULUM !== 'undefined' && TRAVEL_PRACTICE_CURRICULUM.topicName) ? TRAVEL_PRACTICE_CURRICULUM.topicName : 'Daily Routine';
  const activeSentVariant = (currentPracticeStep === 'sentences' && item.levels)
    ? (item.levels[currentPracticeSentenceLevel] || item.levels.easy)
    : null;
  const targetText = (activeSentVariant ? activeSentVariant.text : (item.word || item.phrase || item.text || '')).trim();

  // Format chữ cái âm cuối in đậm và gạch chân chuẩn
  const highlightedContent = formatEndingSoundInText(targetText, currentPracticeSound);

  let stepBadgeText = '';
  let subInfoHTML = '';
  let isPeerCheckEligible = (currentPracticeStep === 'sentences' || currentPracticeStep === 'paragraphs');

  if (currentPracticeStep === 'words') {
    stepBadgeText = `LEVEL 1: SINGLE WORDS (${currentPracticeStepIndex + 1} / ${items.length})`;
    subInfoHTML = `
      <div style="display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-top:0.75rem;">
        <span class="ipa" style="font-size:1.25rem; font-weight:800; color:#2563eb;">${item.ipa}</span>
        <span class="cefr-badge cefr-${(item.level || 'B1').toLowerCase()}">${item.level || 'B1'}</span>
        <span style="font-size:1rem; color:#475569; font-weight:700;">• ${activeTopicTitle}</span>
      </div>
    `;
  } else if (currentPracticeStep === 'phrases') {
    stepBadgeText = `LEVEL 2: PHRASES (${currentPracticeStepIndex + 1} / ${items.length})`;
    subInfoHTML = `
      <div style="margin-top:0.75rem; font-size:1.05rem; color:#475569; font-weight:700; line-height:1.5;">
        💡 Topic context: <span style="color:#0f172a;">${activeTopicTitle}</span>
      </div>
    `;
  } else if (currentPracticeStep === 'sentences') {
    stepBadgeText = `LEVEL 3: PRACTICE SENTENCES (${currentPracticeStepIndex + 1} / ${items.length})`;
    const lvlBtns = ['easy', 'medium', 'hard'].map(lvl => {
      const act = currentPracticeSentenceLevel === lvl;
      const lbl = lvl.charAt(0).toUpperCase() + lvl.slice(1);
      return `<button type="button" onclick="setPracticeSentenceLevel('${lvl}')" style="padding:0.3rem 0.85rem; border-radius:999px; font-size:0.8rem; font-weight:800; cursor:pointer; border:1.5px solid ${act ? '#2563eb' : '#cbd5e1'}; background:${act ? '#2563eb' : '#ffffff'}; color:${act ? '#ffffff' : '#334155'};">${lbl}</button>`;
    }).join('');
    subInfoHTML = `
      <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap; margin-top:0.85rem;">
        <span style="font-size:0.82rem; font-weight:800; color:#475569;">Difficulty Level:</span>
        ${lvlBtns}
      </div>
      <div style="margin-top:0.75rem; font-size:0.875rem; color:#1e40af; background:#eff6ff; padding:0.6rem 1rem; border-radius:var(--radius-md); border:1px solid #bfdbfe;">
        🎙️ <strong>Sentence Practice (${activeTopicTitle}):</strong> Pronounce target ending sound <u style="font-weight:900;">${sMeta.symbol}</u> clearly and click <strong>"Send to Your Peers"</strong> to request partner feedback!
      </div>
    `;
  } else if (currentPracticeStep === 'paragraphs') {
    stepBadgeText = `LEVEL 4: CONTEXTUAL PARAGRAPH — ${item.level || 'Easy'} (${currentPracticeStepIndex + 1} / ${items.length})`;
    subInfoHTML = `
      <div style="margin-top:0.75rem; font-size:0.875rem; color:#1e40af; background:#eff6ff; padding:0.75rem 1rem; border-radius:var(--radius-md); border:1px solid #bfdbfe; line-height:1.6;">
        🎙️ <strong>Paragraph Practice (${activeTopicTitle} • ${item.level || 'Easy'}):</strong> Read expressively with natural intonation and crisp ending sound <u style="font-weight:900;">${sMeta.symbol}</u>!
      </div>
    `;
  }

  // Tình trạng tự đánh giá trước đó
  let statusBanner = '';
  if (currentStatus === 'completed') {
    statusBanner = `<div style="display:inline-flex; align-items:center; gap:0.4rem; padding:4px 12px; background:#dcfce7; color:#15803d; border-radius:9999px; font-weight:800; font-size:0.825rem;">
      ✅ Lesson Completed
    </div>`;
  } else if (currentStatus === 'needs_practice') {
    statusBanner = `<div style="display:inline-flex; align-items:center; gap:0.4rem; padding:4px 12px; background:#fee2e2; color:#b91c1c; border-radius:9999px; font-weight:800; font-size:0.825rem;">
      🔄 Needs More Practice
    </div>`;
  }

  card.innerHTML = `
    <!-- Top Meta Line -->
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:1rem;">
      <div style="display:flex; align-items:center; gap:0.6rem;">
        <span class="tag-pill" style="background:#dbeafe; color:#1d4ed8; font-weight:900; font-size:0.9rem; padding:4px 12px; border-radius:9999px;">
          ${sMeta.title}
        </span>
        <span style="font-size:0.85rem; font-weight:800; color:#64748b;">
          ${stepBadgeText}
        </span>
      </div>
      <div>${statusBanner}</div>
    </div>

    <!-- Presentation Area -->
    <div style="background:#ffffff; border:2px solid #e2e8f0; border-radius:var(--radius-xl); padding:1.75rem; margin-bottom:1.25rem; box-shadow:0 4px 16px rgba(0,0,0,0.03);">
      <div style="font-size:${currentPracticeStep === 'words' ? '2.5rem' : (currentPracticeStep === 'phrases' ? '1.9rem' : (currentPracticeStep === 'sentences' ? '1.45rem' : '1.2rem'))}; font-weight:800; color:#1e293b; line-height:${currentPracticeStep === 'paragraphs' ? '1.9' : '1.5'};">
        ${highlightedContent}
      </div>
      ${subInfoHTML}
    </div>

    <!-- Toolbar: Audio & Recording -->
    <div style="display:flex; flex-wrap:wrap; gap:0.75rem; align-items:center; margin-bottom:1.25rem;">
      <button class="btn-action-primary" style="background:#2563eb; color:white; padding:0.65rem 1.25rem;" onclick="playCurrentPracticeAudio()">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
        <span>Audio (A)</span>
      </button>

      <button id="btnPracticeRecord" class="btn-action-primary" style="background:${isPracticeRecording ? '#ef4444' : '#0284c7'}; color:white; padding:0.65rem 1.25rem;" onclick="togglePracticeRecord()">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
        <span id="practiceRecordBtnText">${isPracticeRecording ? 'Stop Recording ⏹️' : 'Record Practice (🎙️)'}</span>
      </button>

      <button id="btnPracticePlayUser" class="btn-action-secondary" style="display:${practiceRecordedBlob ? 'inline-flex' : 'none'}; padding:0.65rem 1.25rem;" onclick="playPracticeUserRecording()">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        <span>Playback Recording</span>
      </button>

      <button id="btnPracticeSendToPeer" class="btn-action-primary" style="background:linear-gradient(135deg, #4f46e5 0%, #6366f1 100%); color:white; padding:0.65rem 1.25rem; border:none; box-shadow:0 4px 12px rgba(79,70,229,0.28);" onclick="openPracticeSendToPeerModal()">
        <span>🤝 Send to Your Peers</span>
      </button>

      ${practiceRecordedBlob ? `
        <span style="font-size:0.85rem; color:#15803d; font-weight:800; display:inline-flex; align-items:center; gap:0.35rem;">
          <span>✅ Recording Available</span>
        </span>
      ` : ''}
    </div>

    <!-- KHUNG TRANSCRIBE AUDIO (AI SPEECH-TO-TEXT) -->
    ${renderPracticeTranscribeBox(targetText)}

    <!-- KHUNG TỰ ĐÁNH GIÁ & GỬI PEER CHECK -->
    <div style="background:#f8fafc; border:2px dashed #94a3b8; border-radius:var(--radius-xl); padding:1.35rem; margin-bottom:1.5rem;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem; flex-wrap:wrap; gap:0.5rem;">
        <div style="font-weight:900; font-size:1.05rem; color:#1e293b; display:flex; align-items:center; gap:0.5rem;">
          <span>🎯 Now you can evaluate your performance below:</span>
        </div>
        <button type="button" onclick="openPracticeSendToPeerModal()" style="font-size:0.82rem; background:#eef2ff; color:#4338ca; border:1.5px solid #c7d2fe; padding:4px 12px; border-radius:9999px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:0.35rem;">
          <span>🤝 Choose a Peer to Review</span>
        </button>
      </div>

      <p style="font-size:0.9rem; color:#475569; margin:0 0 1.2rem 0; line-height:1.5;">
        Check the <strong>speech recognition transcription</strong> above, listen to your recording to self-evaluate, or click <strong>"Send to Your Peers"</strong> to pick a study partner and send your recording for real peer feedback.
      </p>

      <!-- 2 NÚT TỰ ĐÁNH GIÁ CHÍNH -->
      <div style="display:flex; flex-wrap:wrap; gap:1rem; align-items:center;">
        <!-- NÚT MÀU XANH LÁ: HOÀN THÀNH BÀI HỌC -->
        <button onclick="submitPracticeSelfAssessment('completed')" 
                style="flex:1; min-width:210px; padding:0.9rem 1.5rem; background:#10b981; color:white; border:none; border-radius:var(--radius-lg); font-weight:900; font-size:1.05rem; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:0.6rem; box-shadow:0 4px 14px rgba(16, 185, 129, 0.35); transition:all 0.2s;">
          <span style="font-size:1.3rem;">✅</span>
          <span>Lesson Completed</span>
        </button>

        <!-- NÚT MÀU ĐỎ: CẦN LUYỆN TẬP LẠI -->
        <button onclick="submitPracticeSelfAssessment('needs_practice')" 
                style="flex:1; min-width:210px; padding:0.9rem 1.5rem; background:#ef4444; color:white; border:none; border-radius:var(--radius-lg); font-weight:900; font-size:1.05rem; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:0.6rem; box-shadow:0 4px 14px rgba(239, 68, 68, 0.35); transition:all 0.2s;">
          <span style="font-size:1.3rem;">🔄</span>
          <span>Needs More Practice</span>
        </button>
      </div>

      <!-- Navigation Row -->
      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:1.25rem; border-top:1px solid #e2e8f0; padding-top:0.85rem;">
        <button class="btn-action-secondary" onclick="prevPracticeItem()" style="padding:0.45rem 1rem;">
          <span>⏮️ Previous</span>
        </button>

        <span style="font-size:0.85rem; color:#64748b; font-weight:700;">
          Topic: Travel & Tourism • ${sMeta.symbol}
        </span>

        <button class="btn-action-secondary" onclick="nextPracticeItem()" style="padding:0.45rem 1rem;">
          <span>Next ⏭️</span>
        </button>
      </div>
    </div>
  `;
}

// 4. RENDER KHUNG TRANSCRIBE AUDIO & PHÂN TÍCH NHẬN DIỆN ÂM CUỐI
function renderPracticeTranscribeBox(targetText) {
  // TH1: Khi đang ghi âm
  if (isPracticeRecording) {
    return `
      <div id="practiceTranscribeCard" style="background:#f0f9ff; border:2px solid #0284c7; border-radius:var(--radius-xl); padding:1.25rem 1.5rem; margin-bottom:1.5rem; animation:pulse 1.5s infinite;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.6rem; flex-wrap:wrap; gap:0.5rem;">
          <div style="display:flex; align-items:center; gap:0.5rem; font-weight:900; color:#0369a1; font-size:1rem;">
            <span style="display:inline-block; width:10px; height:10px; background:#ef4444; border-radius:50%; box-shadow:0 0 8px #ef4444;"></span>
            <span>🎙️ Live Transcribing (Speech-to-Text)...</span>
          </div>
          <span style="font-size:0.75rem; background:#bae6fd; color:#0369a1; padding:3px 10px; border-radius:9999px; font-weight:800;">
            Speech-to-Text (en-US)
          </span>
        </div>
        <div id="practiceLiveTranscriptText" style="font-size:1.15rem; font-weight:800; color:#0c4a6e; font-style:italic; background:white; padding:1rem; border-radius:var(--radius-md); border:1.5px solid #7dd3fc; min-height:42px;">
          ${practiceCurrentTranscript ? `"${practiceCurrentTranscript}"` : 'Listening... Start speaking!'}
        </div>
      </div>
    `;
  }

  // TH2: Sau khi thu âm và đã có transcript
  if (practiceRecordedBlob && practiceCurrentTranscript) {
    const diagnosis = generateTranscriptDiagnosis(targetText, practiceCurrentTranscript, currentPracticeSound);
    const theme = diagnosis.theme || getMatchTheme(diagnosis.accuracy);

    return `
      <div id="practiceTranscribeCard" style="background:${theme.cardBg}; border:2px solid ${theme.cardBorder}; border-radius:var(--radius-xl); padding:1.25rem 1.5rem; margin-bottom:1.5rem; box-shadow:0 4px 16px ${theme.cardShadow}; transition:all 0.3s ease;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem; flex-wrap:wrap; gap:0.5rem;">
          <div style="display:flex; align-items:center; gap:0.5rem;">
            <span style="font-size:1.4rem;">🤖</span>
            <span style="font-weight:900; color:${theme.titleColor}; font-size:1.05rem;">
              AI transcribed can make mistakes, you had better check with your peer.
            </span>
          </div>
          <div style="display:flex; align-items:center; gap:0.5rem;">
            <span style="font-size:0.8rem; background:${theme.badgeBg}; color:${theme.badgeColor}; border:1.5px solid ${theme.badgeBorder}; padding:4px 12px; border-radius:9999px; font-weight:900;">
              Match: ${diagnosis.accuracy}%
            </span>
          </div>
        </div>

        <!-- Khung hiển thị câu từ máy nghe ra -->
        <div style="font-size:1.25rem; font-weight:900; color:#0f172a; line-height:1.5; background:white; border:2px solid ${theme.transBoxBorder}; border-radius:var(--radius-md); padding:1rem 1.25rem; margin-bottom:0.85rem;">
          "${practiceCurrentTranscript}"
        </div>

        <!-- Phân tích đối chiếu âm cuối -->
        <div style="background:#ffffff; border:1px solid ${theme.analysisBorder}; border-radius:var(--radius-md); padding:0.85rem 1rem; margin-bottom:0.5rem;">
          <div style="font-weight:900; font-size:0.9rem; color:${theme.analysisHeaderColor}; margin-bottom:0.35rem; display:flex; align-items:center; gap:0.4rem;">
            <span>🔍 Ending Sound Clarity Analysis:</span>
          </div>
          <div style="font-size:0.9rem; color:${theme.analysisTextColor}; line-height:1.6;">
            ${diagnosis.feedbackHTML}
          </div>
        </div>

        <!-- Peer Review CTA inside AI Analysis -->
        <div style="display:flex; align-items:center; justify-content:flex-end; gap:0.5rem; margin-top:0.75rem;">
          <button type="button" class="btn-action-primary" style="background:linear-gradient(135deg, #4f46e5 0%, #6366f1 100%); color:white; border:none; font-size:0.85rem; padding:0.5rem 1.1rem;" onclick="openPracticeSendToPeerModal()">
            🤝 Send to Your Peers for Review
          </button>
        </div>
      </div>
    `;
  }

  // TH3: Đã thu âm nhưng không thu được tiếng rõ
  if (practiceRecordedBlob && !practiceCurrentTranscript) {
    return `
      <div id="practiceTranscribeCard" style="background:#fffbeb; border:2px solid #f59e0b; border-radius:var(--radius-xl); padding:1.25rem 1.5rem; margin-bottom:1.5rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.4rem; flex-wrap:wrap; gap:0.5rem;">
          <div style="display:flex; align-items:center; gap:0.5rem; font-weight:900; color:#b45309;">
            <span style="font-size:1.3rem;">⚠️</span>
            <span>Speech recognition could not clearly detect audio or microphone is quiet</span>
          </div>
          <button type="button" class="btn-action-primary" style="background:linear-gradient(135deg, #4f46e5 0%, #6366f1 100%); color:white; border:none; font-size:0.82rem; padding:0.45rem 1rem;" onclick="openPracticeSendToPeerModal()">
            🤝 Send to Your Peers
          </button>
        </div>
        <p style="font-size:0.875rem; color:#78350f; margin:0 0 0.5rem 0; line-height:1.5;">
          The Speech-to-Text engine could not detect clear English speech (or the mic is muted/in a quiet environment). Click <strong>"Playback Recording"</strong> to check your mic, try recording again, or click <strong>"Send to Your Peers"</strong> to ask a friend to listen and review!
        </p>
      </div>
    `;
  }

  // TH4: Chưa thu âm
  return `
    <div id="practiceTranscribeCard" style="background:#f8fafc; border:1.5px dashed #cbd5e1; border-radius:var(--radius-lg); padding:0.85rem 1.25rem; margin-bottom:1.25rem; display:flex; align-items:center; gap:0.75rem;">
      <span style="font-size:1.4rem;">🤖</span>
      <div style="font-size:0.875rem; color:#64748b; line-height:1.5;">
        <strong>AI Transcriber:</strong> When you click <strong>"Record Practice"</strong>, speech recognition listens and transcribes your pronunciation in real-time so you can verify if your ending sounds are clearly articulated!
      </div>
    </div>
  `;
}

// Bảng màu linh hoạt theo từng khoảng phần trăm Match (90-100% mới xanh lá)
function getMatchTheme(accuracy) {
  if (accuracy >= 90) {
    // 90% - 100%: XANH LÁ (Green - Mastered / Outstanding)
    return {
      cardBg: '#f0fdf4',
      cardBorder: '#22c55e',
      cardShadow: 'rgba(34,197,94,0.18)',
      titleColor: '#15803d',
      badgeBg: '#dcfce7',
      badgeColor: '#15803d',
      badgeBorder: '#86efac',
      transBoxBorder: '#86efac',
      analysisBorder: '#bbf7d0',
      analysisHeaderColor: '#166534',
      analysisTextColor: '#14532d'
    };
  } else if (accuracy >= 70) {
    // 70% - 89%: VÀNG / HỔ PHÁCH (Amber / Yellow - Good)
    return {
      cardBg: '#fffbeb',
      cardBorder: '#f59e0b',
      cardShadow: 'rgba(245,158,11,0.18)',
      titleColor: '#b45309',
      badgeBg: '#fef3c7',
      badgeColor: '#b45309',
      badgeBorder: '#fcd34d',
      transBoxBorder: '#fde68a',
      analysisBorder: '#fed7aa',
      analysisHeaderColor: '#92400e',
      analysisTextColor: '#78350f'
    };
  } else if (accuracy >= 50) {
    // 50% - 69%: CAM (Orange - Fair / Needs attention)
    return {
      cardBg: '#fff7ed',
      cardBorder: '#ea580c',
      cardShadow: 'rgba(234,88,12,0.18)',
      titleColor: '#c2410c',
      badgeBg: '#ffedd5',
      badgeColor: '#c2410c',
      badgeBorder: '#fdba74',
      transBoxBorder: '#fed7aa',
      analysisBorder: '#fed7aa',
      analysisHeaderColor: '#9a3412',
      analysisTextColor: '#7c2d12'
    };
  } else {
    // < 50%: ĐỎ (Red - Needs more practice)
    return {
      cardBg: '#fef2f2',
      cardBorder: '#ef4444',
      cardShadow: 'rgba(239,68,68,0.18)',
      titleColor: '#b91c1c',
      badgeBg: '#fee2e2',
      badgeColor: '#b91c1c',
      badgeBorder: '#fca5a5',
      transBoxBorder: '#fecaca',
      analysisBorder: '#fecaca',
      analysisHeaderColor: '#991b1b',
      analysisTextColor: '#7f1d1d'
    };
  }
}

// So sánh đối chiếu transcript với văn bản gốc
function generateTranscriptDiagnosis(targetText, recognizedText, soundKey) {
  const cleanTargetWords = targetText.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const cleanRecWords = recognizedText.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);

  let matchedCount = 0;
  cleanTargetWords.forEach(w => {
    if (cleanRecWords.includes(w)) matchedCount++;
  });

  const accuracy = Math.min(100, Math.round((matchedCount / Math.max(1, cleanTargetWords.length)) * 100));
  const sMeta = SOUND_METADATA[soundKey] || { symbol: `/${soundKey}/` };

  let feedbackHTML = '';
  if (accuracy >= 90) {
    feedbackHTML = `🎉 <strong>Outstanding (${accuracy}% match)!</strong> Speech recognition accurately captured your spoken words. The target ending sound <u style="font-weight:900;">${sMeta.symbol}</u> was clearly released.`;
  } else if (accuracy >= 70) {
    feedbackHTML = `👍 <strong>Good job (${accuracy}% match).</strong> Most words were recognized. Continue sustaining the target ending sound <u style="font-weight:900;">${sMeta.symbol}</u> for maximum clarity.`;
  } else if (accuracy >= 50) {
    feedbackHTML = `🔍 <strong>Fair attempt (${accuracy}% match).</strong> Some words were recognized, but several ending sounds (<u style="font-weight:900;">${sMeta.symbol}</u>) may have been spoken softly or breezed through.`;
  } else {
    feedbackHTML = `⚠️ <strong>Needs more practice (${accuracy}% match).</strong> Speech recognition detected significant differences. Listen to the Native Audio, slow down slightly, and release ending sound <u style="font-weight:900;">${sMeta.symbol}</u> crisply!`;
  }

  const theme = getMatchTheme(accuracy);
  return { accuracy, feedbackHTML, theme };
}

function simulatePracticeTranscript(text, customTranscript = null) {
  practiceRecordedBlob = new Blob(['simulated'], { type: 'audio/webm' });
  practiceCurrentTranscript = customTranscript || text || 'cruise';
  renderCurrentPracticeCard();
}

// 5. FORMAT IN ĐẬM VÀ GẠCH CHÂN CHỮ CÁI ĐẠI DIỆN ÂM CUỐI NHƯ TRONG FILE PDF
function formatEndingSoundInText(text, soundKey) {
  if (!text) return '';

  return text.split(' ').map(rawWord => {
    const m = rawWord.match(/^(.*?)(\.|,|\?|!|:|;|—|"|\))?$/);
    const wordCore = m ? m[1] : rawWord;
    const punctuation = m ? (m[2] || '') : '';

    let formatted = wordCore;

    if (soundKey === 'z') {
      if (/se$/i.test(wordCore)) {
        formatted = wordCore.replace(/se$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>se</b></u>');
      } else if (/s$/i.test(wordCore)) {
        formatted = wordCore.replace(/s$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>s</b></u>');
      }
    } else if (soundKey === 's') {
      if (/ce$/i.test(wordCore)) {
        formatted = wordCore.replace(/ce$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>ce</b></u>');
      } else if (/ss$/i.test(wordCore)) {
        formatted = wordCore.replace(/ss$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>ss</b></u>');
      } else if (/s$/i.test(wordCore)) {
        formatted = wordCore.replace(/s$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>s</b></u>');
      }
    } else if (soundKey === 't') {
      if (/ed$/i.test(wordCore)) {
        formatted = wordCore.replace(/ed$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>ed</b></u>');
      } else if (/t$/i.test(wordCore)) {
        formatted = wordCore.replace(/t$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>t</b></u>');
      }
    } else if (soundKey === 'v') {
      if (/ve$/i.test(wordCore)) {
        formatted = wordCore.replace(/ve$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>ve</b></u>');
      }
    } else if (soundKey === 'k') {
      if (/que$/i.test(wordCore)) {
        formatted = wordCore.replace(/que$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>que</b></u>');
      } else if (/ck$/i.test(wordCore)) {
        formatted = wordCore.replace(/ck$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>ck</b></u>');
      } else if (/k$/i.test(wordCore)) {
        formatted = wordCore.replace(/k$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>k</b></u>');
      } else if (/c$/i.test(wordCore)) {
        formatted = wordCore.replace(/c$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>c</b></u>');
      }
    } else if (soundKey === 'dʒ') {
      if (/dge$/i.test(wordCore)) {
        formatted = wordCore.replace(/dge$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>dge</b></u>');
      } else if (/ge$/i.test(wordCore)) {
        formatted = wordCore.replace(/ge$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>ge</b></u>');
      }
    } else if (soundKey === 'l') {
      if (/ll$/i.test(wordCore)) {
        formatted = wordCore.replace(/ll$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>ll</b></u>');
      } else if (/le$/i.test(wordCore)) {
        formatted = wordCore.replace(/le$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>le</b></u>');
      } else if (/l$/i.test(wordCore)) {
        formatted = wordCore.replace(/l$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>l</b></u>');
      }
    } else if (soundKey === 'ʃ') {
      if (/sh$/i.test(wordCore)) {
        formatted = wordCore.replace(/sh$/i, '<u style="text-decoration:underline; font-weight:900; color:#2563eb;"><b>sh</b></u>');
      }
    }

    return formatted + punctuation;
  }).join(' ');
}

// 6. PHÁT ÂM NATIVE AUDIO
function playCurrentPracticeAudio() {
  const items = getCurrentStepItems();
  if (items.length === 0) return;
  const item = items[currentPracticeStepIndex];

  // Quy tắc audio:
  // 1. Words & Phrases -> giọng đọc tự nhiên TTS en-US (không dùng file có sẵn)
  // 2. Sentences & Paragraphs -> phát chính xác file .mp3 tương ứng từng câu / level
  if (currentPracticeStep === 'words' || currentPracticeStep === 'phrases') {
    const textToSpeak = (item.word || item.phrase || item.text || '').trim();
    if (typeof speakText === 'function') {
      speakText(textToSpeak, { rate: 0.88, pitch: 1.0 });
    }
    return;
  }

  let textToSpeak = item.text || '';
  let audioPath = item.audio || item.audioUrl || null;
  if (currentPracticeStep === 'sentences' && item.levels) {
    const v = item.levels[currentPracticeSentenceLevel] || item.levels.easy;
    if (v) {
      textToSpeak = v.text || textToSpeak;
      audioPath = v.audio || audioPath;
    }
  }

  if (typeof playModelAudioClip === 'function') {
    playModelAudioClip(audioPath, textToSpeak);
  } else if (typeof speakText === 'function') {
    speakText(textToSpeak, { rate: 0.88, pitch: 1.0 });
  }
}

// 7. THU ÂM BÀI LUYỆN & LIVE SPEECH-TO-TEXT TRANSCRIBER
async function togglePracticeRecord() {
  if (isPracticeRecording) {
    stopPracticeRecording();
  } else {
    startPracticeRecording();
  }
}

async function startPracticeRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    practiceRecordedChunks = [];
    practiceMediaRecorder = new MediaRecorder(stream);
    practiceCurrentTranscript = '';

    // Khởi tạo Web Speech Recognition chạy song song
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        if (practiceSpeechRecognition) {
          try { practiceSpeechRecognition.abort(); } catch (e) {}
        }
        practiceSpeechRecognition = new SpeechRecognition();
        practiceSpeechRecognition.lang = 'en-US';
        practiceSpeechRecognition.continuous = true;
        practiceSpeechRecognition.interimResults = true;
        practiceSpeechRecognition.maxAlternatives = 1;

        let localFinal = '';
        practiceSpeechRecognition.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              localFinal += event.results[i][0].transcript + ' ';
            } else {
              interim += event.results[i][0].transcript;
            }
          }
          practiceCurrentTranscript = (localFinal + interim).trim();
          const liveElem = document.getElementById('practiceLiveTranscriptText');
          if (liveElem) {
            liveElem.textContent = `"${practiceCurrentTranscript}"`;
          }
        };

        practiceSpeechRecognition.onerror = (e) => {
          console.warn("SpeechRecognition notice:", e.error);
        };

        practiceSpeechRecognition.start();
      } catch (e) {
        console.warn("SpeechRecognition start failed:", e);
      }
    }

    practiceMediaRecorder.ondataavailable = e => {
      if (e.data && e.data.size > 0) {
        practiceRecordedChunks.push(e.data);
      }
    };

    practiceMediaRecorder.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      const mime = practiceMediaRecorder.mimeType || 'audio/webm';
      practiceRecordedBlob = new Blob(practiceRecordedChunks, { type: mime });

      const reader = new FileReader();
      reader.onloadend = () => {
        practiceRecordedDataUrl = reader.result;
        renderCurrentPracticeCard();
      };
      reader.readAsDataURL(practiceRecordedBlob);
    };

    practiceMediaRecorder.start(100);
    isPracticeRecording = true;
    updatePracticeRecordButtonUI(true);
    renderCurrentPracticeCard(); // Display Live Transcribe container
  } catch (err) {
    console.error("Microphone access error in Practice Lab:", err);
    if (typeof speaKieNotify === 'function') {
      speaKieNotify("Please allow microphone permissions in your browser to record your practice!", "warning");
    }
  }
}

function stopPracticeRecording() {
  if (practiceSpeechRecognition) {
    try {
      practiceSpeechRecognition.stop();
    } catch (e) {}
    practiceSpeechRecognition = null;
  }

  if (practiceMediaRecorder && practiceMediaRecorder.state !== 'inactive') {
    try { practiceMediaRecorder.requestData(); } catch (e) {}
    practiceMediaRecorder.stop();
  }
  isPracticeRecording = false;
  updatePracticeRecordButtonUI(false);
}

function updatePracticeRecordButtonUI(recording) {
  const btn = document.getElementById('btnPracticeRecord');
  const txt = document.getElementById('practiceRecordBtnText');
  if (btn) {
    btn.style.background = recording ? '#ef4444' : '#0284c7';
  }
  if (txt) {
    txt.textContent = recording ? 'Stop Recording ⏹️' : 'Record Practice (🎙️)';
  }
}

function playPracticeUserRecording() {
  if (practiceRecordedDataUrl) {
    const audio = new Audio(practiceRecordedDataUrl);
    audio.play();
  } else if (practiceRecordedBlob) {
    const url = URL.createObjectURL(practiceRecordedBlob);
    const audio = new Audio(url);
    audio.play();
  } else {
    if (typeof speaKieNotify === 'function') {
      speaKieNotify("No recording yet. Please click Record first!", "warning");
    }
  }
}

// 8. XỬ LÝ TỰ ĐÁNH GIÁ (2 NÚT XANH LÁ & ĐỎ) & LƯU VỀ HÒM THƯ PEER CHECK CHO SENTENCES / PARAGRAPHS
function submitPracticeSelfAssessment(status) { // 'completed' or 'needs_practice'
  const isCompleted = (status === 'completed');
  const soundKey = currentPracticeSound;
  const step = currentPracticeStep;
  const items = getCurrentStepItems();
  if (items.length === 0) return;
  const item = items[currentPracticeStepIndex];

  const sMeta = SOUND_METADATA[soundKey] || { symbol: `/${soundKey}/`, title: `Sound /${soundKey}/` };
  const itemId = `practice_${soundKey}_${step}_${item.index || currentPracticeStepIndex}`;
  const hasRecordingForStreak = Boolean(practiceRecordedBlob || practiceRecordedDataUrl || practiceCurrentTranscript);
  savePracticeItemProgress(itemId, status);
  if (hasRecordingForStreak && typeof window.recordRecordingSelfFeedbackStreak === 'function') {
    window.recordRecordingSelfFeedbackStreak(`Practice ${sMeta.symbol} (${step})`);
  }
  if (typeof window.recordStudiedReviewItem === 'function') {
    const typeMap = { words: 'word', phrases: 'phrase', sentences: 'sentence', paragraphs: 'paragraph' };
    window.recordStudiedReviewItem({
      id: itemId,
      type: typeMap[step] || 'word',
      sound: soundKey,
      text: item.word || item.phrase || item.sentence || item.text || '',
      ipa: item.ipa || sMeta.symbol,
      meaning: item.meaning || '',
      level: item.level || 'B1',
      source: 'practice',
      needsPractice: !isCompleted
    });
  }
  if (isCompleted && window.speaKieOceanPool) window.speaKieOceanPool.recordSoundCompleted(soundKey);

  const stepLabels = {
    words: 'Words',
    phrases: 'Phrases (Collocation & Phrasal verbs)',
    sentences: 'Sentences (Practice Sentences)',
    paragraphs: 'Paragraphs (Contextual Paragraph)'
  };
  const stepLabel = stepLabels[step] || step;
  const itemTitle = item.word || item.phrase || (item.text ? item.text.substring(0, 48) + '...' : `Item ${sMeta.symbol}`);

  // 1. Ghi nhận Learning History & kiểm tra hoàn thành trọn 1 âm trong 1 topic để tính Study Streak (tối đa 1 streak/ngày)
  if (isCompleted) {
    if (typeof addLearningHistoryEntry === 'function') {
      addLearningHistoryEntry({
        lessonType: `Practice: ${sMeta.symbol} (${stepLabel})`,
        lessonTitle: `${itemTitle}`,
        details: `Self-assessment: Mastered for ending sound ${sMeta.symbol}${practiceCurrentTranscript ? ` • AI heard: "${practiceCurrentTranscript}"` : ''}`,
        score: 'Mastered ✅'
      });
    }

    // Kiểm tra tiến độ hoàn thành của cả 4 chặng (words, phrases, sentences, paragraphs) cho âm này trong topic Travel & Tourism
    const prog = getPracticeProgress();
    const stepKeyMap = [
      { key: 'words', listKey: 'level1_words' },
      { key: 'phrases', listKey: 'level2_phrases' },
      { key: 'sentences', listKey: 'level3_sentences' },
      { key: 'paragraphs', listKey: 'level4_paragraphs' }
    ];
    stepKeyMap.forEach(({ key: stKey, listKey }) => {
      const stItems = (TRAVEL_PRACTICE_CURRICULUM?.[listKey] || []).filter(it => it.sound === soundKey);
      if (stItems.length === 0) return;
      const isStepDone = stItems.every((it, idx) => {
        const id = `practice_${soundKey}_${stKey}_${it.index || idx}`;
        return prog[id]?.status === 'completed';
      });
      if (isStepDone && typeof window.recordSoundStageCompletion === 'function') {
        // Chỉ gọi thông báo/tính streak cho bước vừa hoàn thành hoặc khi đủ cả 4 bước
        if (stKey === step) {
          window.recordSoundStageCompletion(soundKey, stKey, 'travel');
        } else {
          // Đồng bộ âm thầm các bước đã xong trước đó vào soundStageProgress để đảm bảo đủ 4/4 sẽ cộng streak ngay
          const s = typeof window.getStreakData === 'function' ? window.getStreakData() : null;
          if (s) {
            const bKey = `travel:${soundKey}`;
            if (!s.soundStageProgress) s.soundStageProgress = {};
            if (!s.soundStageProgress[bKey]) s.soundStageProgress[bKey] = { words: false, phrases: false, sentences: false, paragraphs: false };
            s.soundStageProgress[bKey][stKey] = true;
            if (typeof window.getStreakStorageKey === 'function') {
              localStorage.setItem(window.getStreakStorageKey(), JSON.stringify(s));
            }
          }
        }
      }
    });
  } else {
    // Lưu bài tập "Needs more practice" trực tiếp vào Personal Notebook
    try {
      const fullText = item.word || item.phrase || item.sentence || item.text || itemTitle;
      const rawNb = localStorage.getItem('speaKie_notebook');
      const nbList = rawNb ? JSON.parse(rawNb) : (typeof notebookEntries !== 'undefined' && Array.isArray(notebookEntries) ? notebookEntries : []);
      const existingIdx = nbList.findIndex(e => (e.word || '').trim().toLowerCase() === fullText.trim().toLowerCase() && (e.sound || '').toLowerCase() === soundKey.toLowerCase());
      const noteText = practiceCurrentTranscript
        ? `From Practice (${stepLabel}) • AI heard: "${practiceCurrentTranscript}". Focus on clear ending sound ${sMeta.symbol}.`
        : `From Practice (${stepLabel}) • Needs more practice on ending sound ${sMeta.symbol}.`;

      if (existingIdx >= 0) {
        nbList[existingIdx].status = 'active';
        nbList[existingIdx].note = noteText;
        nbList[existingIdx].date = new Date().toLocaleDateString('vi-VN');
      } else {
        nbList.unshift({
          id: 'nb_prac_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          sound: soundKey,
          source: 'self',
          word: fullText,
          ipa: item.ipa || sMeta.symbol,
          meaning: item.meaning || `${stepLabel} • Travel & Tourism`,
          level: item.level || 'B1',
          status: 'active',
          note: noteText,
          date: new Date().toLocaleDateString('vi-VN')
        });
      }

      localStorage.setItem('speaKie_notebook', JSON.stringify(nbList));
      if (typeof window.reloadNotebookFromStorage === 'function') {
        window.reloadNotebookFromStorage();
      } else {
        if (typeof notebookEntries !== 'undefined') notebookEntries = nbList;
        if (typeof updateNotebookStats === 'function') updateNotebookStats();
        if (typeof renderNotebookList === 'function') renderNotebookList();
      }
    } catch (nbErr) {
      console.warn("Could not save practice item to Personal Notebook:", nbErr);
    }

    if (typeof addLearningHistoryEntry === 'function') {
      addLearningHistoryEntry({
        lessonType: `Practice: ${sMeta.symbol} (${stepLabel})`,
        lessonTitle: `${itemTitle}`,
        details: `Self-assessment: Needs more practice for ending sound ${sMeta.symbol}${practiceCurrentTranscript ? ` • AI heard: "${practiceCurrentTranscript}"` : ''}`,
        score: 'Needs Practice 🔄'
      });
    }
  }

  // 2. Thông báo kết quả tự đánh giá (chỉ gửi sang Peer Check khi người học chủ động bấm "Send to Your Peers" để tránh gửi trùng/gửi nhầm người)
  if (typeof speaKieNotify === 'function') {
    speaKieNotify(
      isCompleted
        ? `✅ Lesson completed! Moving to the next item...`
        : `📌 Saved to Personal Notebook! You can review this item anytime in Personal Notebook.`,
      isCompleted ? 'success' : 'info'
    );
  }

  // Nếu bấm "Lesson Completed" -> tự động chuyển ngay sang câu tiếp theo
  if (isCompleted) {
    nextPracticeItem();
    return;
  }

  // Nếu bấm "Needs more practice" -> giữ lại câu hiện tại để người học nghe lại & luyện tập thêm
  renderPracticeLevelTabs();
  renderPracticeSoundPills();
  renderCurrentPracticeCard();
  renderPracticeItemBank();
}

// 9. ĐIỀU HƯỚNG MỤC TRƯỚC / TIẾP THEO
function prevPracticeItem() {
  const items = getCurrentStepItems();
  if (items.length === 0) return;

  if (currentPracticeStepIndex > 0) {
    currentPracticeStepIndex--;
  } else {
    // Lùi về bước trước
    if (currentPracticeStep === 'paragraphs') {
      currentPracticeStep = 'sentences';
      currentPracticeStepIndex = 4;
    } else if (currentPracticeStep === 'sentences') {
      currentPracticeStep = 'phrases';
      currentPracticeStepIndex = 9;
    } else if (currentPracticeStep === 'phrases') {
      currentPracticeStep = 'words';
      currentPracticeStepIndex = 9;
    }
  }

  practiceRecordedBlob = null;
  practiceRecordedDataUrl = null;
  practiceCurrentTranscript = '';
  renderPracticeLevelTabs();
  renderCurrentPracticeCard();
  renderPracticeItemBank();
}

function nextPracticeItem() {
  const items = getCurrentStepItems();
  if (items.length === 0) return;

  if (currentPracticeStepIndex < items.length - 1) {
    currentPracticeStepIndex++;
  } else {
    // Bước tiếp theo
    if (currentPracticeStep === 'words') {
      currentPracticeStep = 'phrases';
      currentPracticeStepIndex = 0;
    } else if (currentPracticeStep === 'phrases') {
      currentPracticeStep = 'sentences';
      currentPracticeStepIndex = 0;
    } else if (currentPracticeStep === 'sentences') {
      currentPracticeStep = 'paragraphs';
      currentPracticeStepIndex = 0;
    } else {
      // Hết bài paragraph của âm này -> gợi ý sang âm tiếp theo
      const soundKeys = ['z', 's', 't', 'v', 'k', 'dʒ', 'l', 'ʃ'];
      const nextIdx = (soundKeys.indexOf(currentPracticeSound) + 1) % soundKeys.length;
      currentPracticeSound = soundKeys[nextIdx];
      currentPracticeStep = 'words';
      currentPracticeStepIndex = 0;
      if (typeof showCustomToast === 'function') {
        showCustomToast(`🎉 Completed all 4 levels of sound ${SOUND_METADATA[soundKeys[(nextIdx - 1 + 8) % 8]].symbol}! Switching to sound ${SOUND_METADATA[currentPracticeSound].symbol}.`);
      }
    }
  }

  practiceRecordedBlob = null;
  practiceRecordedDataUrl = null;
  practiceCurrentTranscript = '';
  renderPracticeSoundPills();
  renderPracticeLevelTabs();
  renderCurrentPracticeCard();
  renderPracticeItemBank();
}

// 10. LƯỚI TẤT CẢ CÁC BÀI TRONG BƯỚC HIỆN TẠI (ITEM BANK GRID)
function renderPracticeItemBank() {
  const grid = document.getElementById('practiceItemBankGrid');
  if (!grid) return;

  const items = getCurrentStepItems();
  const prog = getPracticeProgress();

  if (items.length === 0) {
    grid.innerHTML = '';
    return;
  }

  grid.innerHTML = items.map((it, idx) => {
    const itemId = `practice_${currentPracticeSound}_${currentPracticeStep}_${it.index || idx}`;
    const status = prog[itemId]?.status;
    const isActive = idx === currentPracticeStepIndex;

    let statusBadge = '';
    if (status === 'completed') statusBadge = '<span style="color:#10b981; font-weight:900; font-size:0.85rem;">✓</span>';
    else if (status === 'needs_practice') statusBadge = '<span style="color:#ef4444; font-weight:900; font-size:0.85rem;">🔄</span>';

    let titleText = '';
    if (currentPracticeStep === 'words') titleText = it.word;
    else if (currentPracticeStep === 'phrases') titleText = it.phrase;
    else if (currentPracticeStep === 'sentences') titleText = `Sentence ${idx + 1}`;
    else titleText = 'Paragraph';

    

    return `
      <div class="word-bank-item ${isActive ? 'active' : ''}" onclick="selectPracticeItem(${idx})" 
           style="cursor:pointer; padding:0.6rem 0.85rem; border-radius:var(--radius-md); border:1.5px solid ${isActive ? '#2563eb' : (status === 'completed' ? '#86efac' : (status === 'needs_practice' ? '#fca5a5' : '#e2e8f0'))}; background:${isActive ? '#eff6ff' : 'white'}; transition:all 0.15s;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.2rem;">
          <span style="font-size:0.75rem; font-weight:900; color:#2563eb;">#${idx + 1}</span>
          <div>${statusBadge}</div>
        </div>
        <div style="font-weight:800; font-size:0.875rem; color:#1e293b; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
          ${titleText}
        </div>
      </div>
    `;
  }).join('');
}

function selectPracticeItem(idx) {
  currentPracticeStepIndex = idx;
  practiceRecordedBlob = null;
  practiceRecordedDataUrl = null;
  practiceCurrentTranscript = '';
  renderCurrentPracticeCard();
  renderPracticeItemBank();
  playCurrentPracticeAudio();
}

function openPracticeSendToPeerModal() {
  if (!practiceRecordedBlob && !practiceRecordedDataUrl) {
    if (typeof speaKieNotify === 'function') {
      speaKieNotify("Please click 'Record Practice (🎙️)' to record your voice first before sending to your peers!", "warning");
    }
    return;
  }

  const data = (typeof TRAVEL_CURRICULUM !== 'undefined') ? TRAVEL_CURRICULUM[currentPracticeSound] : null;
  let targetText = '';
  if (data) {
    if (currentPracticeStep === 'words' && data.words?.[currentPracticeStepIndex]) {
      targetText = data.words[currentPracticeStepIndex].word;
    } else if (currentPracticeStep === 'phrases' && data.phrases?.[currentPracticeStepIndex]) {
      targetText = data.phrases[currentPracticeStepIndex].phrase;
    } else if (currentPracticeStep === 'sentences' && data.sentences?.[currentPracticeStepIndex]) {
      targetText = data.sentences[currentPracticeStepIndex].sentence;
    } else if (currentPracticeStep === 'paragraphs' && data.paragraph) {
      targetText = data.paragraph;
    }
  }

  const audioUrl = practiceRecordedDataUrl || (practiceRecordedBlob ? URL.createObjectURL(practiceRecordedBlob) : null);
  const soundTag = `/${currentPracticeSound}/`;

  if (typeof openSendRecordingModal === 'function') {
    openSendRecordingModal('practice', '', {
      sound: soundTag,
      text: targetText || practiceCurrentTranscript || '',
      audioUrl: audioUrl
    });
  }
}

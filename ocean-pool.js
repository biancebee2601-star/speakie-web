/**
 * SpeaKie Ocean Pool & Pet Habitat System
 * 
 * Rules (100% Study Streak Driven — Sequential Unlocking & Growth):
 * 1. All 10 sea pets unlock and grow sequentially based on daily Study Streak.
 * 2. Each pet #N (N = 1..10) unlocks at StartStreak_N = (N - 1) * 20:
 *    - Pet #1 (Snowy the Seal): unlocks at Streak 0 (Lv.1), reaches Max Lv.5 at Streak 20.
 *    - Pet #2 (Pip the Otter): unlocks at Streak 20 (Lv.1), reaches Max Lv.5 at Streak 40.
 *    - Pet #3 (Finley the Ray): unlocks at Streak 40 (Lv.1), reaches Max Lv.5 at Streak 60.
 *    - ... up to Pet #10 (Lottie the Axolotl): unlocks at Streak 180 (Lv.1), Max Lv.5 at Streak 200.
 * 3. Within each pet's 20-streak growth window, every +5 streak increases its Level & Pool Size:
 *    - Start + 0..4:  Level 1 Cute Baby (Base Baby Size, 56px, scale 1.00)
 *    - Start + 5..9:  Level 2 Growing Junior (+22% Size, 68px, scale 1.22)
 *    - Start + 10..14: Level 3 Thriving (+45% Size, 82px, scale 1.45)
 *    - Start + 15..19: Level 4 Mighty (+70% Size, 96px, scale 1.70)
 *    - Start + 20+:   Level 5 Ocean Titan ✨ (Max Titan Size, 112px, scale 1.98 with sparkling aura)
 */

const SPEAKIE_PETS = [
  {
    id: 'seal',
    name: 'Snowy the Seal',
    species: 'Baby Seal',
    icon: '🦭',
    img: 'assets/pets/seal.png',
    quote: 'Arf! Welcome to our pool! Keep practicing ending sounds!',
    desc: 'The cheerful and loyal mascot of SpeaKie. Loves sunny splashes and clapping fins.'
  },
  {
    id: 'otter',
    name: 'Pip the Otter',
    species: 'Sea Otter',
    icon: '🦦',
    img: 'assets/pets/otter.png',
    quote: 'Floating on my back and cheering for your Study Streak!',
    desc: 'Playful and clever. Clutches a tiny clam shell while floating belly-up.'
  },
  {
    id: 'stingray',
    name: 'Finley the Ray',
    species: 'Blue Stingray',
    icon: '🪁',
    img: 'assets/pets/stingray.png',
    quote: 'Gliding smoothly through the water, just like natural sentence linking!',
    desc: 'Gentle and serene. Glides like an underwater kite with blushing cheeks.'
  },
  {
    id: 'shark',
    name: 'Sharky',
    species: 'Baby Shark',
    icon: '🦈',
    img: 'assets/pets/shark.png',
    quote: 'Chomp! Bite down on those tricky consonant endings!',
    desc: 'Enthusiastic and spirited. Has a wide happy smile and high-fives with its fin.'
  },
  {
    id: 'jellyfish',
    name: 'Bella the Jelly',
    species: 'Glowing Jellyfish',
    icon: '🪼',
    img: 'assets/pets/jellyfish.png',
    quote: 'Pulsing with bright energy whenever you speak clearly!',
    desc: 'Soft and glowing. Drifts gracefully with trailing pastel tentacles.'
  },
  {
    id: 'whale',
    name: 'Bubbles the Whale',
    species: 'Blue Whale',
    icon: '🐋',
    img: 'assets/pets/whale.png',
    quote: 'Spouting heart bubbles for your awesome pronunciation progress!',
    desc: 'Gentle ocean giant with a warm friendly smile and heart-shaped blowhole spouts.'
  },
  {
    id: 'pufferfish',
    name: 'Puff the Puffer',
    species: 'Chubby Pufferfish',
    icon: '🐡',
    img: 'assets/pets/pufferfish.png',
    quote: 'Puffing up with pride every time you maintain your daily streak!',
    desc: 'Round, rosy-cheeked and cute. Puffs up with joy when listening to good English.'
  },
  {
    id: 'seahorse',
    name: 'Sandy the Seahorse',
    species: 'Golden Seahorse',
    icon: '🌾',
    img: 'assets/pets/seahorse.png',
    quote: 'Holding tightly to the reef, steady and confident just like your pitch!',
    desc: 'Curious and calm. Curls its tail neatly around sea grass.'
  },
  {
    id: 'octopus',
    name: 'Inky the Octopus',
    species: 'Pink Octopus',
    icon: '🐙',
    img: 'assets/pets/octopus.png',
    quote: 'Eight tentacles ready to applaud your hard work!',
    desc: 'Clever multitasker. Wiggles all eight arms in synchronous underwater dances.'
  },
  {
    id: 'axolotl',
    name: 'Lottie the Axolotl',
    species: 'Water Salamander',
    icon: '🌸',
    img: 'assets/pets/axolotl.png',
    quote: 'Always smiling! Practice makes progress, step by step!',
    desc: 'Rare magical friend with feathery pink gills and an eternal sweet smile.'
  }
];

const STREAK_PER_PET = 20;
const STREAK_PER_LEVEL = 5;

class SpeaKieOceanPool {
  constructor() {
    this._demoStreakPreview = null;
    this.init();
  }

  init() {
    // Listen for cross-tab localStorage streak changes for real-time sync
    window.addEventListener('storage', (e) => {
      if (e.key && e.key.includes('speaKie_study_streak')) {
        this.onStreakChanged();
      }
    });
  }

  /**
   * Read the learner's real Study Streak count from the live Streak engine.
   */
  getRealStreak() {
    try {
      if (typeof getStreakData === 'function') {
        const s = getStreakData();
        return Math.max(0, Number(s?.count) || 0);
      }
      const key = (typeof getStreakStorageKey === 'function')
        ? getStreakStorageKey()
        : 'speaKie_study_streak';
      const s = JSON.parse(localStorage.getItem(key) || '{}');
      return Math.max(0, Number(s?.count) || 0);
    } catch (e) {
      return 0;
    }
  }

  /**
   * Active Study Streak used for rendering (preview override if user clicked a test button, otherwise real streak).
   */
  getCurrentStreak(streakCount = null) {
    if (streakCount !== null && streakCount !== undefined) {
      return Math.max(0, Number(streakCount) || 0);
    }
    if (typeof this._demoStreakPreview === 'number') {
      return Math.max(0, this._demoStreakPreview);
    }
    return this.getRealStreak();
  }

  isPreviewMode() {
    return typeof this._demoStreakPreview === 'number';
  }

  /**
   * Sequential unlock & growth calculation for a specific pet at index (0..9).
   * Pet #N (N = index + 1) unlocks at StartStreak_N = (N - 1) * 20.
   * Within [StartStreak_N, StartStreak_N + 20]:
   *   +0..+4  => Lv.1 Cute Baby (56px, 1.00x)
   *   +5..+9  => Lv.2 Growing Junior (68px, 1.22x, +22% Size)
   *   +10..+14 => Lv.3 Thriving (82px, 1.45x, +45% Size)
   *   +15..+19 => Lv.4 Mighty (96px, 1.70x, +70% Size)
   *   +20+    => Lv.5 Ocean Titan ✨ (112px, 1.98x, Max Titan Size)
   */
  getPetGrowthInfo(petIndex, streakCount = null) {
    const idx = Math.max(0, Math.min(SPEAKIE_PETS.length - 1, Number(petIndex) || 0));
    const pet = SPEAKIE_PETS[idx];
    const streak = this.getCurrentStreak(streakCount);
    const startStreak = idx * STREAK_PER_PET;
    const maxStreak = startStreak + STREAK_PER_PET;
    const delta = streak - startStreak;
    const unlocked = delta >= 0;

    if (!unlocked) {
      return {
        index: idx,
        petNumber: idx + 1,
        pet,
        streak,
        startStreak,
        maxStreak,
        unlocked: false,
        level: 0,
        scale: 1.0,
        sizePx: 56,
        title: 'Locked',
        bonusDesc: 'Locked',
        nextMilestone: startStreak,
        neededStreak: startStreak - streak,
        barProgressPercent: 0,
        isTitan: false,
        isMax: false
      };
    }

    let level = 1;
    let scale = 1.0;
    let sizePx = 56;
    let title = 'Cute Baby';
    let bonusDesc = 'Base Baby Size';
    let nextMilestone = startStreak + 5;
    let isTitan = false;
    let isMax = false;

    if (delta >= 20) {
      level = 5;
      scale = 1.98;
      sizePx = 112;
      title = 'Ocean Titan ✨';
      bonusDesc = 'Max Titan Size';
      nextMilestone = null;
      isTitan = true;
      isMax = true;
    } else if (delta >= 15) {
      level = 4;
      scale = 1.70;
      sizePx = 96;
      title = 'Mighty';
      bonusDesc = '+70% Size';
      nextMilestone = startStreak + 20;
    } else if (delta >= 10) {
      level = 3;
      scale = 1.45;
      sizePx = 82;
      title = 'Thriving';
      bonusDesc = '+45% Size';
      nextMilestone = startStreak + 15;
    } else if (delta >= 5) {
      level = 2;
      scale = 1.22;
      sizePx = 68;
      title = 'Growing Junior';
      bonusDesc = '+22% Size';
      nextMilestone = startStreak + 10;
    }

    const barProgressPercent = Math.min(100, Math.max(0, Math.round((Math.min(delta, STREAK_PER_PET) / STREAK_PER_PET) * 100)));

    return {
      index: idx,
      petNumber: idx + 1,
      pet,
      streak,
      startStreak,
      maxStreak,
      unlocked: true,
      level,
      scale,
      sizePx,
      title,
      bonusDesc,
      nextMilestone,
      neededStreak: 0,
      barProgressPercent,
      isTitan,
      isMax
    };
  }

  /**
   * Returns growth info for all 10 pets in sequential order.
   */
  getAllPetsGrowthInfo(streakCount = null) {
    const streak = this.getCurrentStreak(streakCount);
    return SPEAKIE_PETS.map((_, idx) => this.getPetGrowthInfo(idx, streak));
  }

  /**
   * Returns all currently unlocked (swimming) pets based on Study Streak.
   */
  getUnlockedPetsInfo(streakCount = null) {
    return this.getAllPetsGrowthInfo(streakCount).filter(info => info.unlocked);
  }

  /**
   * Backward-compatible helper: IDs of pets currently swimming in the pool.
   */
  getAdoptedPetIds(streakCount = null) {
    return this.getUnlockedPetsInfo(streakCount).map(info => info.pet.id);
  }

  /**
   * Returns the currently growing pet (the highest-tier unlocked pet not yet Max Lv.5,
   * or Pet #10 if all 10 pets have reached Max Lv.5).
   */
  getActiveGrowingPetInfo(streakCount = null) {
    const all = this.getAllPetsGrowthInfo(streakCount);
    let active = all[0];
    for (let i = all.length - 1; i >= 0; i--) {
      if (all[i].unlocked && !all[i].isMax) {
        active = all[i];
        return active;
      }
    }
    // If every unlocked pet is already max (streak >= 200), return the last pet (#10)
    return all[all.length - 1];
  }

  /**
   * Backward-compatible alias for active growing pet info.
   */
  getGrowthInfo(streakCount = null) {
    return this.getActiveGrowingPetInfo(streakCount);
  }

  /**
   * Legacy sound-completion hook kept as a safe no-op so old callers do not error
   * or trigger sound-based pet unlocks.
   */
  recordSoundCompleted() {
    // Pet unlocking is now 100% Study Streak driven.
  }

  /**
   * Real-time hook called whenever Study Streak changes (study increment, Supabase sync, or reset).
   */
  onStreakChanged() {
    // Clear any temporary preview so the user's real Study Streak takes immediate effect
    this._demoStreakPreview = null;
    this.updatePoolUI();
  }

  // Render the swimming pets inside .hero-banner-ocean with individual per-pet sizes & levels
  renderSwimmingPets() {
    const banner = document.querySelector('.hero-banner-ocean');
    if (!banner) return;

    let pool = document.getElementById('oceanPoolHabitat');
    if (!pool) {
      pool = document.createElement('div');
      pool.id = 'oceanPoolHabitat';
      pool.className = 'ocean-pool-habitat';
      banner.appendChild(pool);
    }

    const unlockedPets = this.getUnlockedPetsInfo();

    // Defined organic swimming paths strictly bounded inside the pool frame
    const lanes = [
      { topRatio: 0.08, duration: 22, delay: 0, pathClass: 'lane-swim-a' },
      { topRatio: 0.42, duration: 28, delay: -6, pathClass: 'lane-swim-b' },
      { topRatio: 0.85, duration: 25, delay: -12, pathClass: 'lane-swim-c' },
      { topRatio: 0.22, duration: 32, delay: -18, pathClass: 'lane-swim-d' },
      { topRatio: 0.60, duration: 26, delay: -9, pathClass: 'lane-swim-e' },
      { topRatio: 0.96, duration: 30, delay: -15, pathClass: 'lane-swim-f' },
      { topRatio: 0.30, duration: 24, delay: -4, pathClass: 'lane-swim-g' },
      { topRatio: 0.72, duration: 34, delay: -21, pathClass: 'lane-swim-h' },
      { topRatio: 0.14, duration: 27, delay: -11, pathClass: 'lane-swim-i' },
      { topRatio: 0.90, duration: 29, delay: -17, pathClass: 'lane-swim-j' }
    ];

    pool.innerHTML = unlockedPets.map((pg, index) => {
      const pet = pg.pet;
      const lane = lanes[index % lanes.length];
      const isTitanGlow = pg.isTitan ? 'pet-titan-aura' : '';

      return `
        <div class="swimming-pet ${lane.pathClass} ${isTitanGlow}" 
             data-pet-id="${pet.id}" 
             style="--pet-size:${pg.sizePx}px; top:max(6px, calc(8px + (100% - var(--pet-size) - 18px) * ${lane.topRatio})); animation-duration:${lane.duration}s; animation-delay:${lane.delay}s; --pet-scale:${pg.scale};"
             onclick="window.speaKieOceanPool.onPetClick('${pet.id}', this)"
             title="Click to interact with ${pet.name} (Lv.${pg.level}/5)!">
          <div class="pet-inner-body" style="width:${pg.sizePx}px; height:${pg.sizePx}px;">
            <img src="${pet.img}" alt="${pet.name}" class="pet-img" />
            <div class="pet-bubbles-stream"></div>
          </div>
        </div>
      `;
    }).join('');

    this.updatePoolBadge();
  }

  updatePoolBadge() {
    const unlockedPets = this.getUnlockedPetsInfo();
    const active = this.getActiveGrowingPetInfo();

    const heroContent = document.querySelector('.hero-content');
    if (!heroContent) return;

    let badge = document.getElementById('heroPoolBtn');
    if (!badge) {
      badge = document.createElement('button');
      badge.id = 'heroPoolBtn';
      badge.className = 'hero-pool-btn';
      badge.onclick = () => this.openAdoptionModal();

      const cta = heroContent.querySelector('.hero-cta-btn');
      if (cta && cta.parentNode) {
        cta.parentNode.insertBefore(badge, cta.nextSibling);
      } else {
        heroContent.appendChild(badge);
      }
    }

    const titanIcon = active.isTitan ? '✨' : '';
    badge.innerHTML = `
      <span class="pool-badge-title">Ocean Pool: <strong>${unlockedPets.length}/${SPEAKIE_PETS.length}</strong> Pets</span>
      <span class="pool-growth-tag lv-${active.level}">${titanIcon}${active.pet.icon} Lv.${active.level} (${active.bonusDesc})</span>
    `;
    badge.classList.remove('pool-adopt-ready-glow');
  }

  updatePoolUI() {
    this.renderSwimmingPets();
    const modal = document.getElementById('petAdoptionModal');
    if (modal && modal.style.display !== 'none') {
      this.renderAdoptionModalList();
    }
  }

  onPetClick(petId, element) {
    const petIndex = SPEAKIE_PETS.findIndex(p => p.id === petId);
    if (petIndex < 0) return;
    const pg = this.getPetGrowthInfo(petIndex);
    const pet = pg.pet;

    // Trigger energetic backflip jump on inner body so pet jumps cleanly
    const innerBody = element.querySelector('.pet-inner-body') || element;
    innerBody.classList.add('pet-backflip');
    setTimeout(() => innerBody.classList.remove('pet-backflip'), 900);

    // Floating speech bubble inside .hero-banner-ocean (unflipped)
    const banner = document.querySelector('.hero-banner-ocean');
    if (banner && element) {
      let floating = document.getElementById('oceanPetFloatingBubble');
      if (!floating) {
        floating = document.createElement('div');
        floating.id = 'oceanPetFloatingBubble';
        floating.className = 'pet-speech-bubble';
        floating.style.position = 'absolute';
        floating.style.zIndex = '60';
        floating.style.pointerEvents = 'none';
        banner.appendChild(floating);
      }

      floating.innerHTML = `
        <div class="pet-bubble-title">#${pg.petNumber} ${pet.name} ${pet.icon}</div>
        <div class="pet-bubble-desc">${pg.title} (Lv.${pg.level}/5 • Streak ${pg.streak}💧)</div>
        <div class="pet-bubble-quote">"${pet.quote}"</div>
      `;

      const bannerRect = banner.getBoundingClientRect();
      const petRect = element.getBoundingClientRect();
      const centerX = (petRect.left - bannerRect.left) + (petRect.width / 2);
      const clampedX = Math.max(125, Math.min(bannerRect.width - 125, centerX));
      const topY = Math.max(10, (petRect.top - bannerRect.top) - 12);

      floating.style.left = clampedX + 'px';
      floating.style.bottom = 'auto';
      floating.style.top = topY + 'px';
      floating.style.transform = 'translate(-50%, -100%)';

      if (topY < 75) {
        floating.style.top = Math.min(bannerRect.height - 90, (petRect.bottom - bannerRect.top) + 8) + 'px';
        floating.style.transform = 'translate(-50%, 0)';
      }

      floating.classList.add('visible');
      clearTimeout(this._bubbleHideTimer);
      this._bubbleHideTimer = setTimeout(() => {
        floating.classList.remove('visible');
      }, 3400);
    }

    if (typeof speaKieNotify === 'function') {
      speaKieNotify(`${pet.icon} ${pet.name} (Lv.${pg.level}/5): "${pet.quote}"`, 'info', 3500);
    }
  }

  // Open Pet Habitat Modal
  openAdoptionModal() {
    let modal = document.getElementById('petAdoptionModal');
    if (!modal) {
      this.createAdoptionModalDOM();
      modal = document.getElementById('petAdoptionModal');
    }
    this.renderAdoptionModalList();
    if (modal) {
      modal.style.display = 'flex';
      modal.classList.add('show');
    }
  }

  closeAdoptionModal() {
    const modal = document.getElementById('petAdoptionModal');
    if (modal) {
      modal.classList.remove('show');
      modal.style.display = 'none';
    }
  }

  createAdoptionModalDOM() {
    const modal = document.createElement('div');
    modal.id = 'petAdoptionModal';
    modal.className = 'cute-modal-backdrop';
    modal.style.display = 'none';

    modal.innerHTML = `
      <div class="cute-modal-card modal-flex-shell" style="max-width: 780px; width:95%; max-height:85dvh; display:flex; flex-direction:column; overflow:hidden;">
        <!-- Header (Fixed) -->
        <div class="modal-cute-header modal-flex-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1.5px solid #e2e8f0; padding-bottom:1rem; margin-bottom:1rem; flex-shrink:0;">
          <div style="display:flex; align-items:center; gap:0.65rem;">
            <div style="font-size:2rem; width:48px; height:48px; display:flex; align-items:center; justify-content:center; background:#e0f2fe; border-radius:var(--radius-lg);">🏊</div>
            <div>
              <h3 style="margin:0; font-size:1.35rem; font-weight:900; color:var(--text-main);">My Ocean Pool Habitat</h3>
              <p style="margin:0.2rem 0 0; font-size:0.875rem; color:var(--text-muted);">
                Keep your daily <strong>Study Streak</strong> to unlock and grow all 10 sea pets sequentially! Every +5 streak levels up your active pet, and reaching Lv.5 (20 streaks) unlocks the next sea friend.
              </p>
            </div>
          </div>
          <button class="modal-close-btn" onclick="window.speaKieOceanPool.closeAdoptionModal()" style="background:#f1f5f9; border:none; width:34px; height:34px; border-radius:50%; font-size:1.1rem; cursor:pointer; flex-shrink:0;">✕</button>
        </div>

        <!-- Scrollable Modal Body -->
        <div class="modal-flex-body" style="flex:1 1 0%; min-height:0; overflow-y:auto; overscroll-behavior:contain; padding-right:0.25rem;">
        <!-- Active Pet Streak Growth Tracker Banner -->
        <div id="poolModalGrowthBanner" style="background:linear-gradient(135deg, #eff6ff 0%, #e0f2fe 100%); border:1.5px solid #bfdbfe; border-radius:var(--radius-xl); padding:1rem 1.25rem; margin-bottom:1.25rem; display:flex; flex-direction:column; gap:0.65rem;">
          <!-- Dynamically populated by renderAdoptionModalList -->
        </div>

        <!-- Sequential Unlock Progress Summary -->
        <div id="poolModalUnlockProgress" style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:var(--radius-lg); padding:0.85rem 1.15rem; margin-bottom:1.25rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
          <!-- Dynamically populated -->
        </div>

        <!-- 10 Sea Pets Sequential Grid -->
        <div id="poolModalPetGrid" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap:1rem; margin-bottom:1.25rem;">
          <!-- Dynamically populated -->
        </div>

        <!-- Interactive Streak Testing Controls -->
        <div style="background:#fdf4ff; border:1.5px dashed #f0abfc; border-radius:var(--radius-lg); padding:0.85rem 1rem; margin-top:0.5rem;">
          <div style="font-size:0.825rem; font-weight:900; color:#a21caf; margin-bottom:0.5rem; display:flex; align-items:center; gap:0.4rem; flex-wrap:wrap;">
            <span>⚡ Interactive Testing Controls:</span>
            <span style="font-size:0.75rem; font-weight:600; color:#c026d3;">(Quickly test sequential pet unlocking &amp; level growth by Study Streak in real-time)</span>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:0.45rem;">
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.7rem; color:#0284c7; border-color:#7dd3fc; font-weight:800;" onclick="window.speaKieOceanPool.testAdjustStreak(1)">+1 Streak</button>
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.7rem; color:#2563eb; border-color:#93c5fd; font-weight:800;" onclick="window.speaKieOceanPool.testAdjustStreak(5)">+5 Streak</button>
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.7rem; color:#dc2626; border-color:#fca5a5; font-weight:800;" onclick="window.speaKieOceanPool.testSetStreak(0)">Reset Streak 0</button>
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.65rem; color:#16a34a; border-color:#86efac;" onclick="window.speaKieOceanPool.testSetStreak(10)">Streak 10 (Pet #1 Lv.3)</button>
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.65rem; color:#d97706; border-color:#fde047;" onclick="window.speaKieOceanPool.testSetStreak(20)">Streak 20 (Pet #2 Lv.1)</button>
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.65rem; color:#9333ea; border-color:#d8b4fe;" onclick="window.speaKieOceanPool.testSetStreak(40)">Streak 40 (Pet #3 Lv.1)</button>
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.65rem; color:#7c3aed; border-color:#c4b5fd;" onclick="window.speaKieOceanPool.testSetStreak(60)">Streak 60 (Pet #4 Lv.1)</button>
            <button id="poolResetRealStreakBtn" class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.7rem; color:#475569; border-color:#cbd5e1; display:none;" onclick="window.speaKieOceanPool.testResetToRealStreak()">↺ Back to Real Streak</button>
          </div>
        </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
  }

  renderAdoptionModalList() {
    const streak = this.getCurrentStreak();
    const allPets = this.getAllPetsGrowthInfo(streak);
    const unlockedPets = allPets.filter(p => p.unlocked);
    const maxedPets = allPets.filter(p => p.isMax);
    const active = this.getActiveGrowingPetInfo(streak);
    const nextLocked = allPets.find(p => !p.unlocked) || null;
    const isPreview = this.isPreviewMode();

    // Show/hide "Back to Real Streak" button
    const resetRealBtn = document.getElementById('poolResetRealStreakBtn');
    if (resetRealBtn) {
      resetRealBtn.style.display = isPreview ? 'inline-flex' : 'none';
    }

    // 1. Dynamic Active Pet Growth Banner
    const growthBanner = document.getElementById('poolModalGrowthBanner');
    if (growthBanner) {
      const s0 = active.startStreak;
      const previewTag = isPreview
        ? `<span style="margin-left:0.4rem; font-size:0.7rem; font-weight:800; color:#9333ea; background:#f3e8ff; border:1px solid #d8b4fe; padding:0.12rem 0.45rem; border-radius:999px;">Preview Mode</span>`
        : '';

      growthBanner.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; gap:0.55rem;">
            <span style="font-size:1.65rem;">${active.pet.icon}</span>
            <div>
              <div style="font-weight:900; font-size:1.05rem; color:#1e40af; display:flex; align-items:center; flex-wrap:wrap;">
                Study Streak Pet Growth: <strong style="margin-left:0.3rem;">#${active.petNumber} ${active.pet.name} — ${active.title}</strong>${previewTag}
              </div>
              <div style="font-size:0.8rem; color:#3b82f6;">
                Your daily streak is <strong>${streak} day${streak === 1 ? '' : 's'}</strong> • Active pet size: <strong>${active.bonusDesc}</strong> (${active.sizePx}px)
              </div>
            </div>
          </div>
          <div style="background:${active.isMax ? 'linear-gradient(135deg, #7c3aed, #2563eb)' : '#2563eb'}; color:white; font-weight:900; font-size:0.85rem; padding:0.35rem 0.85rem; border-radius:999px; white-space:nowrap;">
            Growth Stage ${active.level}/5
          </div>
        </div>
        <div style="background:white; border-radius:999px; height:8px; width:100%; overflow:hidden; border:1px solid #bfdbfe;">
          <div style="background:linear-gradient(90deg, #38bdf8, #2563eb); height:100%; width:${active.barProgressPercent}%; transition:width 0.35s ease;"></div>
        </div>
        <div style="font-size:0.75rem; color:#64748b; display:flex; justify-content:space-between; gap:0.25rem;">
          <span style="font-weight:800; color:#2563eb;">Streak ${s0} (Lv.1)</span>
          <span style="${streak >= s0 + 5 ? 'font-weight:900; color:#2563eb;' : ''}">Streak ${s0 + 5} (Lv.2)</span>
          <span style="${streak >= s0 + 10 ? 'font-weight:900; color:#2563eb;' : ''}">Streak ${s0 + 10} (Lv.3)</span>
          <span style="${streak >= s0 + 15 ? 'font-weight:900; color:#2563eb;' : ''}">Streak ${s0 + 15} (Lv.4)</span>
          <span style="${streak >= s0 + 20 ? 'font-weight:900; color:#7c3aed;' : ''}">Streak ${s0 + 20} (Lv.5)</span>
        </div>
      `;
    }

    // 2. Sequential Unlock Progress Summary (100% Streak-based, no Mastered Sounds)
    const progressEl = document.getElementById('poolModalUnlockProgress');
    if (progressEl) {
      let statusMsg = '';
      if (maxedPets.length >= SPEAKIE_PETS.length) {
        statusMsg = '🎉 <strong>Ocean Legend!</strong> All 10 sea pets have reached <strong>Max Level 5 Titan ✨</strong>!';
      } else if (nextLocked) {
        const daysLeft = nextLocked.neededStreak;
        statusMsg = `🔥 <strong>Current Streak: ${streak} day${streak === 1 ? '' : 's'}</strong> • Reach <strong>${nextLocked.startStreak} Streak</strong> (+${daysLeft} more) to unlock <strong>#${nextLocked.petNumber} ${nextLocked.pet.name}</strong>!`;
      } else {
        const remainingForFinalMax = Math.max(0, active.maxStreak - streak);
        statusMsg = `🌟 <strong>All 10 sea pets unlocked!</strong> Reach <strong>${active.maxStreak} Streak</strong> (+${remainingForFinalMax} more) to grow <strong>${active.pet.name}</strong> to Max Lv.5 Titan!`;
      }

      progressEl.innerHTML = `
        <div style="font-size:0.875rem; color:#334155;">
          ${statusMsg}
        </div>
        <div style="display:flex; align-items:center; gap:0.45rem; font-size:0.8rem; font-weight:800; color:#2563eb;">
          <span>Swimming: ${unlockedPets.length}/${SPEAKIE_PETS.length}</span>
          <span>•</span>
          <span>Max Lv.5: ${maxedPets.length}/${SPEAKIE_PETS.length}</span>
        </div>
      `;
    }

    // 3. Grid of 10 Sequential Pets
    const grid = document.getElementById('poolModalPetGrid');
    if (grid) {
      grid.innerHTML = allPets.map(pg => {
        const pet = pg.pet;
        const isUnlocked = pg.unlocked;
        const isCurrentActive = (pg.index === active.index && !pg.isMax);

        let statusBadge = '';
        if (pg.isMax) {
          statusBadge = `
            <span style="display:inline-flex; align-items:center; gap:0.35rem; color:#7c3aed; font-weight:900; font-size:0.82rem; padding:0.4rem 0.85rem; background:#f5f3ff; border-radius:999px; border:1px solid #c4b5fd;">
              ✓ Swimming • Lv.5 Max ✨
            </span>
          `;
        } else if (isUnlocked) {
          statusBadge = `
            <div style="display:flex; flex-direction:column; align-items:center; gap:0.25rem;">
              <span style="display:inline-flex; align-items:center; gap:0.35rem; color:#059669; font-weight:900; font-size:0.82rem; padding:0.4rem 0.85rem; background:#ecfdf5; border-radius:999px; border:1px solid #a7f3d0;">
                ✓ Swimming • Lv.${pg.level}/5
              </span>
              <span style="font-size:0.72rem; font-weight:700; color:#2563eb;">
                ${pg.bonusDesc} • Next Lv.${pg.level + 1} at ${pg.nextMilestone} Streak
              </span>
            </div>
          `;
        } else {
          statusBadge = `
            <span style="display:inline-flex; align-items:center; gap:0.3rem; color:#64748b; font-weight:800; font-size:0.8rem; padding:0.4rem 0.8rem; background:#f1f5f9; border-radius:999px; border:1px solid #e2e8f0;">
              🔒 Unlocks at ${pg.startStreak} Streak
            </span>
          `;
        }

        const cardBorder = pg.isMax
          ? '#c4b5fd'
          : (isCurrentActive ? '#60a5fa' : (isUnlocked ? '#93c5fd' : '#e2e8f0'));
        const cardShadow = isUnlocked
          ? '0 6px 16px -4px rgba(59,130,246,0.18)'
          : '0 2px 8px rgba(0,0,0,0.04)';

        return `
          <div style="position:relative; background:white; border:1.5px solid ${cardBorder}; border-radius:var(--radius-xl); padding:1rem; display:flex; flex-direction:column; align-items:center; text-align:center; box-shadow:${cardShadow}; transition:transform 0.15s ease;">
            <span style="position:absolute; top:0.65rem; left:0.65rem; font-size:0.68rem; font-weight:900; color:${isUnlocked ? '#1d4ed8' : '#94a3b8'}; background:${isUnlocked ? '#eff6ff' : '#f1f5f9'}; padding:0.15rem 0.45rem; border-radius:999px;">
              #${pg.petNumber}
            </span>
            <div style="position:relative; width:88px; height:88px; margin-bottom:0.75rem; display:flex; align-items:center; justify-content:center; background:${isUnlocked ? '#eff6ff' : '#f8fafc'}; border-radius:50%; border:1.5px dashed ${isUnlocked ? (pg.isMax ? '#8b5cf6' : '#3b82f6') : '#cbd5e1'};">
              <img src="${pet.img}" alt="${pet.name}" style="max-width:72px; max-height:72px; object-fit:contain; filter:${isUnlocked ? 'none' : 'grayscale(75%) opacity(0.6)'};" />
              ${isUnlocked ? `<span style="position:absolute; bottom:0; right:0; background:${pg.isMax ? '#7c3aed' : '#3b82f6'}; color:white; font-size:0.68rem; font-weight:900; border-radius:999px; min-width:22px; height:22px; padding:0 4px; display:flex; align-items:center; justify-content:center;">L${pg.level}</span>` : ''}
            </div>
            <div style="font-weight:900; font-size:1rem; color:var(--text-main); margin-bottom:0.15rem;">${pet.name}</div>
            <div style="font-size:0.75rem; font-weight:700; color:#2563eb; margin-bottom:0.4rem;">${pet.species}</div>
            <div style="font-size:0.775rem; color:var(--text-muted); line-height:1.4; margin-bottom:0.85rem; flex-grow:1;">
              ${pet.desc}
            </div>
            <div>
              ${statusBadge}
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // Testing Helper: Set preview Study Streak in Ocean Pool (does NOT overwrite real saved Study Streak)
  testSetStreak(streakCount) {
    const val = Math.max(0, Math.round(Number(streakCount) || 0));
    this._demoStreakPreview = val;
    this.updatePoolUI();
    const active = this.getActiveGrowingPetInfo(val);
    const unlockedCount = this.getUnlockedPetsInfo(val).length;
    if (typeof speaKieNotify === 'function') {
      speaKieNotify(`⚡ Ocean Pool Preview: Streak ${val} • ${unlockedCount}/10 Pets • Active: #${active.petNumber} ${active.pet.name} (Lv.${active.level}/5 ${active.bonusDesc})`, 'info');
    }
  }

  // Testing Helper: Increment/decrement preview Study Streak flexibly (+1, +5, etc.)
  testAdjustStreak(delta) {
    const current = this.getCurrentStreak();
    this.testSetStreak(Math.max(0, current + (Number(delta) || 0)));
  }

  // Testing Helper: Return from Preview Mode to the user's real live Study Streak
  testResetToRealStreak() {
    this._demoStreakPreview = null;
    this.updatePoolUI();
    const real = this.getRealStreak();
    if (typeof speaKieNotify === 'function') {
      speaKieNotify(`↺ Synced back to your real Study Streak (${real} day${real === 1 ? '' : 's'})! 💧`, 'success');
    }
  }
}

// Global Singleton Initialization
window.speaKieOceanPool = new SpeaKieOceanPool();

// Ensure pool is rendered when DOM loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.speaKieOceanPool.renderSwimmingPets();
  });
} else {
  window.speaKieOceanPool.renderSwimmingPets();
}

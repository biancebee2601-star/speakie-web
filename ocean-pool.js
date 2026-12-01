/**
 * SpeaKie Ocean Pool & Pet Habitat System
 * 
 * Rules:
 * 1. Completing 2 sound lessons/exercises unlocks 1 new sea pet adoption for the pool.
 * 2. All adopted pets swim actively inside the hero ocean banner with smooth organic animations.
 * 3. Pets grow in size as the learner maintains their Study Streak:
 *    - Streak 0–4: Level 1 Baby (Base size 56px, scale 1.0)
 *    - Streak 5–9: Level 2 (+22% size growth, scale 1.22)
 *    - Streak 10–14: Level 3 (+44% size growth, scale 1.44)
 *    - Streak 15–19: Level 4 (+68% size growth, scale 1.68)
 *    - Streak 20+: Level 5 Ocean Titan (+95% size growth, scale 1.95 with sparkling aura ✨)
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

class SpeaKieOceanPool {
  constructor() {
    this.storageKeyPets = 'speaKie_adopted_pets';
    this.storageKeySounds = 'speaKie_completed_sounds';
    this.init();
  }

  init() {
    // Default starter pet: Snowy the Seal
    if (!localStorage.getItem(this.storageKeyPets)) {
      localStorage.setItem(this.storageKeyPets, JSON.stringify(['seal']));
    }
    if (!localStorage.getItem(this.storageKeySounds)) {
      localStorage.setItem(this.storageKeySounds, JSON.stringify([]));
    }
  }

  getAdoptedPetIds() {
    try {
      const arr = JSON.parse(localStorage.getItem(this.storageKeyPets) || '["seal"]');
      return Array.isArray(arr) && arr.length > 0 ? arr : ['seal'];
    } catch (e) {
      return ['seal'];
    }
  }

  getCompletedSounds() {
    try {
      const arr = JSON.parse(localStorage.getItem(this.storageKeySounds) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  // Calculate adoption allowance: 1 starter + 1 per completed sound (all 8 sounds mastered = full 10/10 pets!)
  getMaxAdoptableCount() {
    const sounds = this.getCompletedSounds();
    if (sounds.length >= 8) return SPEAKIE_PETS.length;
    return Math.min(SPEAKIE_PETS.length, 1 + sounds.length);
  }

  getAvailableAdoptionTokens() {
    const maxAdoptable = this.getMaxAdoptableCount();
    const currentCount = this.getAdoptedPetIds().length;
    return Math.max(0, Math.min(SPEAKIE_PETS.length, maxAdoptable) - currentCount);
  }

  // Track sound completion and check if a new pet can be adopted
  recordSoundCompleted(soundKey) {
    if (!soundKey) return;
    const cleanKey = soundKey.replace(/[\/\[\]]/g, '').toLowerCase();
    const sounds = this.getCompletedSounds();

    if (!sounds.includes(cleanKey)) {
      sounds.push(cleanKey);
      localStorage.setItem(this.storageKeySounds, JSON.stringify(sounds));

      const totalCompleted = sounds.length;
      this.triggerAdoptionUnlockCelebration(totalCompleted);
      this.updatePoolUI();
    }
  }

  triggerAdoptionUnlockCelebration(totalSounds) {
    const tokens = this.getAvailableAdoptionTokens();
    if (typeof showCustomToast === 'function') {
      showCustomToast(`🎉 Milestone Reached: ${totalSounds} Sounds Mastered! You can now adopt a new sea pet into your pool! 🏊✨`, 'success');
    }
    
    // Highlight pool badge with bounce animation
    const badge = document.getElementById('heroPoolBtn');
    if (badge) {
      badge.classList.add('pool-adopt-ready-glow');
    }

    // Auto open modal after short delay
    setTimeout(() => {
      this.openAdoptionModal();
    }, 1200);
  }

  adoptPet(petId) {
    const adopted = this.getAdoptedPetIds();
    if (adopted.includes(petId)) {
      if (typeof showCustomToast === 'function') showCustomToast('This pet is already swimming happily in your pool! 🏊');
      return false;
    }

    const tokens = this.getAvailableAdoptionTokens();
    if (tokens <= 0) {
      if (typeof showCustomToast === 'function') {
        showCustomToast('Complete 2 more sound lessons to earn your next adoption slot! 🔒', 'warning');
      }
      return false;
    }

    adopted.push(petId);
    localStorage.setItem(this.storageKeyPets, JSON.stringify(adopted));

    const pet = SPEAKIE_PETS.find(p => p.id === petId) || { name: 'New Pet' };
    if (typeof showCustomToast === 'function') {
      showCustomToast(`🎉 Welcome ${pet.name} to your Ocean Pool! 🌊 Watch them swim!`, 'success');
    }

    this.updatePoolUI();
    this.renderAdoptionModalList();

    // Trigger joyful animation on newly added pet
    setTimeout(() => {
      const el = document.querySelector(`.swimming-pet[data-pet-id="${petId}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        el.classList.add('pet-celebrate-spawn');
        setTimeout(() => el.classList.remove('pet-celebrate-spawn'), 1800);
      }
    }, 300);

    return true;
  }

  /**
   * Growth Calculator based on Study Streak:
   * Streak 0–4: Lv 1 (Baby, 56px, 1.0x)
   * Streak 5–9: Lv 2 (Growing, 68px, 1.22x)
   * Streak 10–14: Lv 3 (Thriving, 82px, 1.45x)
   * Streak 15–19: Lv 4 (Mighty, 96px, 1.70x)
   * Streak 20+: Lv 5 (Ocean Titan ✨, 112px, 1.98x with magical aura)
   */
  getGrowthInfo(streakCount = null) {
    if (streakCount === null && typeof this._demoStreakPreview === 'number') {
      streakCount = this._demoStreakPreview;
    }
    if (streakCount === null) {
      if (typeof getStreakData === 'function') {
        streakCount = getStreakData()?.count || 0;
      } else {
        try {
          const s = (typeof getStreakData === 'function')
            ? getStreakData()
            : JSON.parse(localStorage.getItem('speaKie_study_streak') || '{}');
          streakCount = s.count || 0;
        } catch (e) {
          streakCount = 0;
        }
      }
    }

    let level = 1;
    let scale = 1.0;
    let sizePx = 56;
    let title = 'Baby';
    let nextMilestone = 5;
    let progressPercent = (streakCount / 5) * 100;
    let bonusDesc = 'Base Size';
    let isTitan = false;

    if (streakCount >= 20) {
      level = 5;
      scale = 1.98;
      sizePx = 112;
      title = 'Ocean Titan ✨';
      nextMilestone = null;
      progressPercent = 100;
      bonusDesc = '+98% Size (Titan Aura)';
      isTitan = true;
    } else if (streakCount >= 15) {
      level = 4;
      scale = 1.70;
      sizePx = 96;
      title = 'Mighty';
      nextMilestone = 20;
      progressPercent = ((streakCount - 15) / 5) * 100;
      bonusDesc = '+70% Size';
    } else if (streakCount >= 10) {
      level = 3;
      scale = 1.45;
      sizePx = 82;
      title = 'Thriving';
      nextMilestone = 15;
      progressPercent = ((streakCount - 10) / 5) * 100;
      bonusDesc = '+45% Size';
    } else if (streakCount >= 5) {
      level = 2;
      scale = 1.22;
      sizePx = 68;
      title = 'Growing Junior';
      nextMilestone = 10;
      progressPercent = ((streakCount - 5) / 5) * 100;
      bonusDesc = '+22% Size';
    } else {
      level = 1;
      scale = 1.0;
      sizePx = 56;
      title = 'Cute Baby';
      nextMilestone = 5;
      progressPercent = (streakCount / 5) * 100;
      bonusDesc = 'Base Baby Size';
    }

    return {
      streak: streakCount,
      level,
      scale,
      sizePx,
      title,
      nextMilestone,
      progressPercent: Math.min(100, Math.max(0, Math.round(progressPercent))),
      bonusDesc,
      isTitan
    };
  }

  // Render the swimming pets inside .hero-banner-ocean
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

    const adoptedIds = this.getAdoptedPetIds();
    const growth = this.getGrowthInfo();

    // Defined organic swimming paths strictly bounded inside the pool frame (topRatio: 0.0 = top padding, 1.0 = bottom padding)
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

    pool.innerHTML = adoptedIds.map((id, index) => {
      const pet = SPEAKIE_PETS.find(p => p.id === id);
      if (!pet) return '';
      const lane = lanes[index % lanes.length];
      const isTitanGlow = growth.isTitan ? 'pet-titan-aura' : '';

      return `
        <div class="swimming-pet ${lane.pathClass} ${isTitanGlow}" 
             data-pet-id="${pet.id}" 
             style="--pet-size:${growth.sizePx}px; top:max(6px, calc(8px + (100% - var(--pet-size) - 18px) * ${lane.topRatio})); animation-duration:${lane.duration}s; animation-delay:${lane.delay}s; --pet-scale:${growth.scale};"
             onclick="window.speaKieOceanPool.onPetClick('${pet.id}', this)"
             title="Click to interact with ${pet.name}!">
          <div class="pet-inner-body" style="width:${growth.sizePx}px; height:${growth.sizePx}px;">
            <img src="${pet.img}" alt="${pet.name}" class="pet-img" />
            <div class="pet-bubbles-stream"></div>
          </div>
        </div>
      `;
    }).join('');

    this.updatePoolBadge(growth);
  }

  updatePoolBadge(growth = null) {
    if (!growth) growth = this.getGrowthInfo();
    const adopted = this.getAdoptedPetIds();
    const sounds = this.getCompletedSounds();
    const tokens = this.getAvailableAdoptionTokens();

    const heroContent = document.querySelector('.hero-content');
    if (!heroContent) return;

    let badge = document.getElementById('heroPoolBtn');
    if (!badge) {
      badge = document.createElement('button');
      badge.id = 'heroPoolBtn';
      badge.className = 'hero-pool-btn';
      badge.onclick = () => this.openAdoptionModal();

      // Insert near the hero CTA button
      const cta = heroContent.querySelector('.hero-cta-btn');
      if (cta && cta.parentNode) {
        cta.parentNode.insertBefore(badge, cta.nextSibling);
      } else {
        heroContent.appendChild(badge);
      }
    }

    const tokenAlert = tokens > 0 ? `<span class="pool-token-pill">+${tokens} Adopt! ✨</span>` : '';
    const titanIcon = growth.isTitan ? '✨' : '';

    badge.innerHTML = `
      <span class="pool-badge-title">Ocean Pool: <strong>${adopted.length}/10</strong> Pets</span>
      <span class="pool-growth-tag lv-${growth.level}">${titanIcon}Lv.${growth.level} (${growth.bonusDesc})</span>
      ${tokenAlert}
    `;

    if (tokens > 0) {
      badge.classList.add('pool-adopt-ready-glow');
    } else {
      badge.classList.remove('pool-adopt-ready-glow');
    }
  }

  updatePoolUI() {
    this.renderSwimmingPets();
  }

  onPetClick(petId, element) {
    const pet = SPEAKIE_PETS.find(p => p.id === petId);
    if (!pet) return;

    const growth = this.getGrowthInfo();

    // Trigger energetic backflip jump on inner body so pet jumps cleanly
    const innerBody = element.querySelector('.pet-inner-body') || element;
    innerBody.classList.add('pet-backflip');
    setTimeout(() => innerBody.classList.remove('pet-backflip'), 900);

    // Hiển thị khung lời thoại độc lập ngay trong .hero-banner-ocean (KHÔNG nằm trong phần tử bị lật scaleX(-1))
    // Đảm bảo chữ LUÔN xuôi chiều, dễ đọc kể cả khi con vật đang bơi quay ngược lại!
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
        <div class="pet-bubble-title">${pet.name} ${pet.icon}</div>
        <div class="pet-bubble-desc">${growth.title} (Lv.${growth.level} • Streak ${growth.streak}💧)</div>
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

      // Đảm bảo không bị đẩy lên quá mép trên của banner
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
      speaKieNotify(`${pet.icon} ${pet.name}: "${pet.quote}"`, 'info', 3500);
    }
  }

  // Open Pet Adoption & Pool Management Modal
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
      <div class="cute-modal-card" style="max-width: 780px; width:95%; max-height:90vh; overflow-y:auto;">
        <!-- Header -->
        <div class="modal-cute-header" style="display:flex; justify-content:space-between; align-items:center; border-bottom:1.5px solid #e2e8f0; padding-bottom:1rem; margin-bottom:1.25rem;">
          <div style="display:flex; align-items:center; gap:0.65rem;">
            <div style="font-size:2rem; width:48px; height:48px; display:flex; align-items:center; justify-content:center; background:#e0f2fe; border-radius:var(--radius-lg);">🏊</div>
            <div>
              <h3 style="margin:0; font-size:1.35rem; font-weight:900; color:var(--text-main);">My Ocean Pool Habitat</h3>
              <p style="margin:0.2rem 0 0; font-size:0.875rem; color:var(--text-muted);">
                Complete 1 sound lesson to adopt a new sea pet (master all 8 sounds to unlock all 10/10 pets!). Keep your daily Streak to watch them grow!
              </p>
            </div>
          </div>
          <button class="modal-close-btn" onclick="window.speaKieOceanPool.closeAdoptionModal()" style="background:#f1f5f9; border:none; width:34px; height:34px; border-radius:50%; font-size:1.1rem; cursor:pointer;">✕</button>
        </div>

        <!-- Streak Growth Tracker Banner -->
        <div id="poolModalGrowthBanner" style="background:linear-gradient(135deg, #eff6ff 0%, #e0f2fe 100%); border:1.5px solid #bfdbfe; border-radius:var(--radius-xl); padding:1rem 1.25rem; margin-bottom:1.25rem; display:flex; flex-direction:column; gap:0.65rem;">
          <!-- Dynamically populated by renderAdoptionModalList -->
        </div>

        <!-- Progress to Next Adoption -->
        <div id="poolModalUnlockProgress" style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:var(--radius-lg); padding:0.85rem 1.15rem; margin-bottom:1.25rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
          <!-- Dynamically populated -->
        </div>

        <!-- 10 Sea Pets Adoption Grid -->
        <div id="poolModalPetGrid" style="display:grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap:1rem; margin-bottom:1.25rem;">
          <!-- Dynamically populated -->
        </div>

        <!-- Testing Shortcut Controls (For Instant Demonstration of Growth & Unlocking) -->
        <div style="background:#fdf4ff; border:1.5px dashed #f0abfc; border-radius:var(--radius-lg); padding:0.85rem 1rem; margin-top:0.5rem;">
          <div style="font-size:0.825rem; font-weight:900; color:#a21caf; margin-bottom:0.4rem; display:flex; align-items:center; gap:0.4rem;">
            <span>⚡ Interactive Testing Controls:</span>
            <span style="font-size:0.75rem; font-weight:600; color:#c026d3;">(Quickly test pet growth and sound unlocking in real-time)</span>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:0.45rem;">
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.65rem;" onclick="window.speaKieOceanPool.testSetStreak(0)">Streak 0 (Lv.1 Baby)</button>
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.65rem; color:#2563eb; border-color:#93c5fd;" onclick="window.speaKieOceanPool.testSetStreak(5)">Streak 5 (Lv.2 +22% Size)</button>
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.65rem; color:#16a34a; border-color:#86efac;" onclick="window.speaKieOceanPool.testSetStreak(10)">Streak 10 (Lv.3 +45% Size)</button>
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.65rem; color:#d97706; border-color:#fde047;" onclick="window.speaKieOceanPool.testSetStreak(15)">Streak 15 (Lv.4 +70% Size)</button>
            <button class="btn-action-secondary" style="font-size:0.775rem; padding:0.35rem 0.65rem; color:#9333ea; border-color:#d8b4fe;" onclick="window.speaKieOceanPool.testSetStreak(20)">Streak 20+ (Lv.5 Titan ✨)</button>
            <button class="btn-action-primary" style="font-size:0.775rem; padding:0.35rem 0.75rem; background:#0ea5e9;" onclick="window.speaKieOceanPool.testUnlockSounds(1)">+1 Sound Completed (Earn 1 Pet)</button>
            <button class="btn-action-primary" style="font-size:0.775rem; padding:0.35rem 0.75rem; background:#10b981;" onclick="window.speaKieOceanPool.testUnlockSounds(8)">🌊 Unlock All 10 Pets (Demo)</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
  }

  renderAdoptionModalList() {
    const growth = this.getGrowthInfo();
    const adopted = this.getAdoptedPetIds();
    const sounds = this.getCompletedSounds();
    const tokens = this.getAvailableAdoptionTokens();
    const maxAdoptable = this.getMaxAdoptableCount();

    // 1. Growth Banner
    const growthBanner = document.getElementById('poolModalGrowthBanner');
    if (growthBanner) {
      growthBanner.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div style="display:flex; align-items:center; gap:0.5rem;">
            <span style="font-size:1.6rem;">🌱</span>
            <div>
              <div style="font-weight:900; font-size:1.05rem; color:#1e40af;">Study Streak Pet Growth: <strong>${growth.title}</strong></div>
              <div style="font-size:0.8rem; color:#3b82f6;">Your daily streak is <strong>${growth.streak} days</strong> • Pets size bonus: <strong>${growth.bonusDesc}</strong> (${growth.sizePx}px)</div>
            </div>
          </div>
          <div style="background:#2563eb; color:white; font-weight:900; font-size:0.85rem; padding:0.35rem 0.8rem; border-radius:999px;">
            Growth Stage ${growth.level}/5
          </div>
        </div>
        <div style="background:white; border-radius:999px; height:8px; width:100%; overflow:hidden; border:1px solid #bfdbfe;">
          <div style="background:linear-gradient(90deg, #38bdf8, #2563eb); height:100%; width:${growth.progressPercent}%; transition:width 0.4s ease;"></div>
        </div>
        <div style="font-size:0.75rem; color:#64748b; display:flex; justify-content:space-between;">
          <span>Streak 0 (Lv.1)</span>
          <span style="${growth.streak >= 5 ? 'font-weight:900; color:#2563eb;' : ''}">Streak 5 (Lv.2)</span>
          <span style="${growth.streak >= 10 ? 'font-weight:900; color:#2563eb;' : ''}">Streak 10 (Lv.3)</span>
          <span style="${growth.streak >= 15 ? 'font-weight:900; color:#2563eb;' : ''}">Streak 15 (Lv.4)</span>
          <span style="${growth.streak >= 20 ? 'font-weight:900; color:#7c3aed;' : ''}">Streak 20+ (Lv.5 Titan)</span>
        </div>
      `;
    }

    // 2. Unlock progress
    const progressEl = document.getElementById('poolModalUnlockProgress');
    if (progressEl) {
      const neededForNext = 2 - (sounds.length % 2);
      const isMaxAdopted = (adopted.length >= SPEAKIE_PETS.length);

      let statusMsg = '';
      if (isMaxAdopted) {
        statusMsg = '🎉 <strong>Incredible!</strong> You have adopted all 10 sea animals into your pool!';
      } else if (tokens > 0) {
        statusMsg = `✨ <strong>${tokens} Adoption Slot${tokens > 1 ? 's' : ''} Available!</strong> Select a new sea friend below to adopt.`;
      } else {
        statusMsg = `🔒 <strong>Master ${neededForNext} more sound${neededForNext > 1 ? 's' : ''}</strong> to unlock your next pet adoption! (Completed: ${sounds.length} sounds)`;
      }

      progressEl.innerHTML = `
        <div style="font-size:0.875rem; color:#334155;">
          ${statusMsg}
        </div>
        <div style="display:flex; align-items:center; gap:0.4rem; font-size:0.8rem; font-weight:800; color:#2563eb;">
          <span>Swimming: ${adopted.length}/10</span>
          <span>•</span>
          <span>Mastered Sounds: [${sounds.map(s => '/' + s + '/').join(', ') || 'None yet'}]</span>
        </div>
      `;
    }

    // 3. Grid of Pets
    const grid = document.getElementById('poolModalPetGrid');
    if (grid) {
      grid.innerHTML = SPEAKIE_PETS.map(pet => {
        const isAdopted = adopted.includes(pet.id);
        const canAdopt = (!isAdopted && tokens > 0);

        let actionButton = '';
        if (isAdopted) {
          actionButton = `
            <span style="display:inline-flex; align-items:center; gap:0.35rem; color:#059669; font-weight:900; font-size:0.85rem; padding:0.4rem 0.8rem; background:#ecfdf5; border-radius:999px; border:1px solid #a7f3d0;">
              ✓ Swimming in Pool
            </span>
          `;
        } else if (canAdopt) {
          actionButton = `
            <button class="btn-action-primary" style="padding:0.45rem 1rem; font-size:0.85rem; background:linear-gradient(135deg, #10b981, #059669); box-shadow:0 4px 12px rgba(16,185,129,0.35);" 
                    onclick="window.speaKieOceanPool.adoptPet('${pet.id}')">
              Adopt into Pool ✨
            </button>
          `;
        } else {
          actionButton = `
            <span style="display:inline-flex; align-items:center; gap:0.3rem; color:#94a3b8; font-weight:700; font-size:0.8rem; padding:0.4rem 0.75rem; background:#f1f5f9; border-radius:999px;">
              🔒 Needs 1 Sound
            </span>
          `;
        }

        return `
          <div style="background:white; border:1.5px solid ${isAdopted ? '#93c5fd' : (canAdopt ? '#86efac' : '#e2e8f0')}; border-radius:var(--radius-xl); padding:1rem; display:flex; flex-direction:column; align-items:center; text-align:center; box-shadow:${isAdopted ? '0 6px 16px -4px rgba(59,130,246,0.18)' : '0 2px 8px rgba(0,0,0,0.04)'}; transition:transform 0.15s ease;">
            <div style="position:relative; width:88px; height:88px; margin-bottom:0.75rem; display:flex; align-items:center; justify-content:center; background:${isAdopted ? '#eff6ff' : '#f8fafc'}; border-radius:50%; border:1.5px dashed ${isAdopted ? '#3b82f6' : '#cbd5e1'};">
              <img src="${pet.img}" alt="${pet.name}" style="max-width:72px; max-height:72px; object-fit:contain; filter:${isAdopted ? 'none' : (canAdopt ? 'none' : 'grayscale(70%) opacity(0.65)')};" />
              ${isAdopted ? '<span style="position:absolute; bottom:0; right:0; background:#3b82f6; color:white; font-size:0.7rem; border-radius:50%; width:20px; height:20px; display:flex; align-items:center; justify-content:center;">🏊</span>' : ''}
            </div>
            <div style="font-weight:900; font-size:1rem; color:var(--text-main); margin-bottom:0.15rem;">${pet.name}</div>
            <div style="font-size:0.75rem; font-weight:700; color:#2563eb; margin-bottom:0.4rem;">${pet.species}</div>
            <div style="font-size:0.775rem; color:var(--text-muted); line-height:1.4; margin-bottom:0.85rem; flex-grow:1;">
              ${pet.desc}
            </div>
            <div>
              ${actionButton}
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // Testing Helper: Preview pet growth stage in Ocean Pool ONLY (does NOT overwrite real Study Streak!)
  testSetStreak(streakCount) {
    this._demoStreakPreview = Number(streakCount) || 0;
    this.updatePoolUI();
    this.renderAdoptionModalList();
    const g = this.getGrowthInfo(this._demoStreakPreview);
    if (typeof speaKieNotify === 'function') {
      speaKieNotify(`⚡ Ocean Pool Preview: Lv.${g.level} ${g.title} (${g.bonusDesc}) — your real Study Streak is untouched! 🌱`, 'info');
    }
  }

  // Testing Helper: Add completed sounds to unlock pet adoptions (up to all 10/10 pets)
  testUnlockSounds(count = 1) {
    const allSounds = ['z', 's', 't', 'v', 'k', 'dʒ', 'l', 'ʃ'];
    const current = this.getCompletedSounds();
    const unmastered = allSounds.filter(s => !current.includes(s));

    const toAdd = unmastered.slice(0, count);
    if (toAdd.length === 0) {
      if (typeof speaKieNotify === 'function') {
        speaKieNotify('🌊 All 8 sounds mastered — all 10/10 pet slots are unlocked!', 'success');
      }
      this.renderAdoptionModalList();
      return;
    }
    toAdd.forEach(s => {
      if (!current.includes(s)) current.push(s);
    });
    localStorage.setItem(this.storageKeySounds, JSON.stringify(current));
    this.updatePoolUI();
    this.renderAdoptionModalList();
    if (typeof speaKieNotify === 'function') {
      speaKieNotify(`🎉 Unlocked ${toAdd.length} sound(s)! You can now adopt up to ${this.getMaxAdoptableCount()}/10 pets! 🏊`, 'success');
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

(function () {
  const { getLang, setLang, onChange, apply } = window.AtoZI18n;

  const INSTALL_COPY = {
    en: {
      open_atozlk: 'Open AtoZlk',
      badge_text: 'Official Web App • Android · iPhone · Desktop',
      subtitle: 'Get instant one-tap access to trusted Sri Lankan businesses, services, and local shops across all 22 categories and 25 districts.',
      status_checking: 'Follow your device instructions below or tap Install when supported by your browser.',
      status_ready: 'Ready! Tap "Install AtoZlk App" below to add AtoZlk directly to your device.',
      status_ios: 'On iPhone / iPad Safari: use Share → "Add to Home Screen" in the guide below.',
      status_manual: 'Use the browser menu ("Install app" or "Add to Home screen") for your device below.',
      status_installed: 'AtoZlk Market Place is already installed in app mode on this device.',
      guides_title: 'How to Install on Your Device',
      guides_subtitle: 'Works smoothly on Android phones, iPhone / iPad, and Desktop browsers.',
      android_badge: 'Android',
      android_title: 'Android (Chrome / Edge / Samsung)',
      android_step_1: 'Tap the "Install AtoZlk App" button above when available.',
      android_step_2: 'Or open browser menu (⋮) and choose "Install app" or "Add to Home screen".',
      android_step_3: 'Confirm "Install" to add AtoZlk directly to your home screen and app drawer.',
      ios_badge: 'iPhone & iPad',
      ios_title: 'iPhone & iPad (Safari)',
      desktop_badge: 'Desktop',
      desktop_title: 'Windows / Mac / Linux (Chrome / Edge)',
      desktop_step_1: 'Click the "Install AtoZlk App" button above when prompted by your browser.',
      desktop_step_2: 'Or click the Install app icon in the right side of the browser address bar.',
      desktop_step_3: 'Click "Install" to launch AtoZlk in its own standalone desktop window.'
    },
    si: {
      open_atozlk: 'AtoZlk විවෘත කරන්න',
      badge_text: 'නිල වෙබ් යෙදුම • Android · iPhone · Desktop',
      subtitle: 'ශ්‍රී ලංකාව පුරා වර්ගීකරණ 22 ක සහ දිස්ත්‍රික්ක 25 ක විශ්වාසනීය ව්‍යාපාර, සේවා සහ දේශීය වෙළඳසැල් වෙත ක්ෂණිකව පිවිසෙන්න.',
      status_checking: 'පහත ඔබේ උපාංගයට අදාළ උපදෙස් අනුගමනය කරන්න හෝ සහාය දක්වන්නේ නම් ස්ථාපනය ඔබන්න.',
      status_ready: 'සූදානම්! ඔබේ උපාංගයට සෘජුවම එක් කිරීමට පහත "AtoZlk යෙදුම ස්ථාපනය කරන්න" ඔබන්න.',
      status_ios: 'iPhone / iPad Safari මත: පහත උපදෙස් අනුව Share → "Add to Home Screen" භාවිතා කරන්න.',
      status_manual: 'පහත උපදෙස් අනුව බ්‍රව්සර් මෙනුවෙන් ("Install app" හෝ "Add to Home screen") ස්ථාපනය කරන්න.',
      status_installed: 'AtoZlk Market Place දැනටමත් මෙම උපාංගයේ යෙදුම් ආකාරයෙන් ස්ථාපනය කර ඇත.',
      guides_title: 'ඔබේ උපාංගයේ ස්ථාපනය කරන ආකාරය',
      guides_subtitle: 'Android දුරකථන, iPhone / iPad සහ Desktop බ්‍රව්සර් මත සුමටව ක්‍රියා කරයි.',
      android_badge: 'Android',
      android_title: 'Android (Chrome / Edge / Samsung)',
      android_step_1: 'සහාය ඇති විට ඉහත "AtoZlk යෙදුම ස්ථාපනය කරන්න" බොත්තම ඔබන්න.',
      android_step_2: 'නැතහොත් බ්‍රව්සර් මෙනුව (⋮) විවෘත කර "Install app" හෝ "Add to Home screen" තෝරන්න.',
      android_step_3: 'ඔබේ මුල් තිරයට එක් කිරීමට "Install" තහවුරු කරන්න.',
      ios_badge: 'iPhone සහ iPad',
      ios_title: 'iPhone සහ iPad (Safari)',
      desktop_badge: 'Desktop',
      desktop_title: 'Windows / Mac / Linux (Chrome / Edge)',
      desktop_step_1: 'බ්‍රව්සරය අවස්ථාව ලබා දෙන විට ඉහත "AtoZlk යෙදුම ස්ථාපනය කරන්න" ක්ලික් කරන්න.',
      desktop_step_2: 'නැතහොත් බ්‍රව්සර් ලිපින තීරුවේ දකුණු පස ඇති Install අයිකනය ක්ලික් කරන්න.',
      desktop_step_3: 'ස්වාධීන කවුළුවකින් AtoZlk විවෘත කිරීමට "Install" ක්ලික් කරන්න.'
    },
    ta: {
      open_atozlk: 'AtoZlk ஐத் திறக்கவும்',
      badge_text: 'அதிகாரப்பூர்வ வலைச் செயலி • Android · iPhone · Desktop',
      subtitle: 'இலங்கை முழுவதும் உள்ள 22 வகைகள் மற்றும் 25 மாவட்டங்களில் நம்பகமான வணிகங்கள், சேவைகள் மற்றும் உள்ளூர் கடைகளை உடனுக்குடன் அணுகுங்கள்.',
      status_checking: 'கீழே உள்ள உங்கள் சாதனத்திற்கான வழிகாட்டியைப் பின்பற்றவும் அல்லது உலாவி ஆதரிக்கும் போது நிறுவவும்.',
      status_ready: 'தயார்! உங்கள் சாதனத்தில் சேர்க்க கீழே உள்ள "AtoZlk செயலியை நிறுவவும்" என்பதைத் தட்டவும்.',
      status_ios: 'iPhone / iPad Safari இல்: கீழே உள்ள Share → "Add to Home Screen" வழிகாட்டியைப் பயன்படுத்தவும்.',
      status_manual: 'கீழே உள்ள உங்கள் சாதனத்திற்கான உலாவி மெனுவில் ("Install app" / "Add to Home screen") நிறுவவும்.',
      status_installed: 'AtoZlk Market Place ஏற்கனவே இந்தச் சாதனத்தில் செயலியாக நிறுவப்பட்டுள்ளது.',
      guides_title: 'உங்கள் சாதனத்தில் நிறுவுவது எப்படி',
      guides_subtitle: 'Android, iPhone / iPad மற்றும் Desktop உலாவிகளில் சிறப்பாகச் செயல்படும்.',
      android_badge: 'Android',
      android_title: 'Android (Chrome / Edge / Samsung)',
      android_step_1: 'கிடைக்கும்போது மேலே உள்ள "AtoZlk செயலியை நிறுவவும்" பொத்தானைத் தட்டவும்.',
      android_step_2: 'அல்லது உலாவி மெனுவை (⋮) திறந்து "Install app" அல்லது "Add to Home screen" என்பதைத் தேர்ந்தெடுக்கவும்.',
      android_step_3: 'உங்கள் முகப்புத் திரையில் சேர்க்க "Install" என்பதை உறுதிப்படுத்தவும்.',
      ios_badge: 'iPhone & iPad',
      ios_title: 'iPhone & iPad (Safari)',
      desktop_badge: 'Desktop',
      desktop_title: 'Windows / Mac / Linux (Chrome / Edge)',
      desktop_step_1: 'உலாவி அனுமதிக்கும் போது மேலே உள்ள "AtoZlk செயலியை நிறுவவும்" பொத்தானைக் கிளிக் செய்யவும்.',
      desktop_step_2: 'அல்லது முகவரிப் பட்டியின் வலது பக்கத்தில் உள்ள Install ஐகானைக் கிளிக் செய்யவும்.',
      desktop_step_3: 'தனிச் செயலி சாளரத்தில் AtoZlk ஐத் திறக்க "Install" என்பதைக் கிளிக் செய்யவும்.'
    }
  };

  let deferredPrompt = null;
  let currentStatusKey = 'status_checking';

  function isStandalonePwa() {
    return (
      Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true
    );
  }

  function detectPlatform() {
    const ua = window.navigator.userAgent || '';
    const isIos =
      /iP(hone|ad|od)/i.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    if (isIos) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    return 'desktop';
  }

  function applyInstallTranslations() {
    const lang = getLang();
    const dict = INSTALL_COPY[lang] || INSTALL_COPY.en;
    document.querySelectorAll('[data-install-i18n]').forEach((el) => {
      const key = el.getAttribute('data-install-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    const statusTextEl = document.getElementById('installStatusText');
    if (statusTextEl && dict[currentStatusKey]) {
      statusTextEl.textContent = dict[currentStatusKey];
    }
  }

  function updateInstallUi() {
    const installBtn = document.getElementById('installAppBtn');
    const banner = document.getElementById('installStatusBanner');
    const platform = detectPlatform();

    document.querySelectorAll('.install-guide-card').forEach((card) => {
      card.classList.remove('is-highlighted');
    });

    const guideId = platform === 'ios' ? 'guideIos' : platform === 'android' ? 'guideAndroid' : 'guideDesktop';
    document.getElementById(guideId)?.classList.add('is-highlighted');

    banner?.classList.remove('is-ready', 'is-installed');

    if (isStandalonePwa()) {
      currentStatusKey = 'status_installed';
      banner?.classList.add('is-installed');
      if (installBtn) installBtn.hidden = true;
    } else if (deferredPrompt) {
      currentStatusKey = 'status_ready';
      banner?.classList.add('is-ready');
      if (installBtn) installBtn.hidden = false;
    } else if (platform === 'ios') {
      currentStatusKey = 'status_ios';
      if (installBtn) installBtn.hidden = false;
    } else {
      currentStatusKey = 'status_manual';
      if (installBtn) installBtn.hidden = false;
    }

    applyInstallTranslations();
  }

  function registerExistingSw() {
    if (!('serviceWorker' in navigator)) return;
    const doRegister = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
    };
    if (document.readyState === 'complete') {
      doRegister();
    } else {
      window.addEventListener('load', doRegister, { once: true });
    }
  }

  function init() {
    apply();
    applyInstallTranslations();
    registerExistingSw();

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    });

    onChange(() => {
      applyInstallTranslations();
    });

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      updateInstallUi();
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      updateInstallUi();
    });

    document.getElementById('installAppBtn')?.addEventListener('click', async () => {
      if (deferredPrompt) {
        const promptEvent = deferredPrompt;
        deferredPrompt = null;
        try {
          await promptEvent.prompt();
          await promptEvent.userChoice;
        } catch (_err) {
          // Prompt cancelled or unavailable
        }
        updateInstallUi();
        return;
      }

      const platform = detectPlatform();
      const targetId = platform === 'ios' ? 'guideIos' : platform === 'android' ? 'guideAndroid' : 'guideDesktop';
      const targetEl = document.getElementById(targetId);
      currentStatusKey = platform === 'ios' ? 'status_ios' : 'status_manual';
      applyInstallTranslations();
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    updateInstallUi();
  }

  init();
})();

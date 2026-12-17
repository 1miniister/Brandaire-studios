/* Brandaire Studio: page interactions and motion.
   Plain JavaScript. The one library is Lenis, for smooth scrolling: each page
   loads it from a CDN, and everything still works without it. The FAQ on the
   Services page needs no script: it uses <details>. */
(function () {
  'use strict';

  // Tells the safety timer in each page's <head> that the script loaded, so
  // the scroll animations can stay on.
  window.__revealReady = true;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var root = document.documentElement;
  var header = document.querySelector('.site-header');

  /* ---------- Smooth scrolling (mouse wheel and trackpad) ----------
     Lenis eases the page to a stop instead of moving in steps. Touch screens
     keep their own scrolling, and the page scrolls normally if Lenis can't
     load or the visitor has asked their device to reduce motion. Links to a
     section still scroll there smoothly (scroll-behavior in styles.css). */
  var lenis = null;

  var startSmoothScroll = function () {
    if (lenis || reduceMotion || typeof window.Lenis !== 'function') return;
    lenis = new window.Lenis({
      autoRaf: true,          // Lenis runs its own animation loop
      lerp: 0.1,              // how quickly the page catches up: lower is softer
      allowNestedScroll: true // boxes that scroll by themselves still do
    });
  };

  // Lenis loads in parallel with this file, so it may arrive first or last.
  startSmoothScroll();
  var lenisScript = document.getElementById('lenis-script');
  if (!lenis && lenisScript) lenisScript.addEventListener('load', startSmoothScroll);

  /* ---------- Header: stays at the top, frosted once the page scrolls ---------- */
  if (header) {
    // Shared with styles.css, so links to a section stop below the header.
    var setHeaderHeight = function () {
      root.style.setProperty('--header-h', header.offsetHeight + 'px');
    };

    var setHeaderState = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
    };

    if ('ResizeObserver' in window) new ResizeObserver(setHeaderHeight).observe(header);
    else window.addEventListener('resize', setHeaderHeight);
    setHeaderHeight();

    setHeaderState();
    window.addEventListener('scroll', setHeaderState, { passive: true });
  }

  /* ---------- Menu links: the label rolls up to a lime copy on hover ----------
     Each link's text goes inside <span class="roll"><span class="roll-label">.
     The lime copy is drawn by CSS (a text shadow), so screen readers still
     hear each link name once. */
  document.querySelectorAll('.nav-link').forEach(function (link) {
    var label = document.createElement('span');
    label.className = 'roll-label';
    label.textContent = link.textContent.trim();

    var mask = document.createElement('span');
    mask.className = 'roll';
    mask.appendChild(label);

    link.textContent = '';
    link.appendChild(mask);
  });

  /* ---------- Mobile menu (tablet and phone) ---------- */
  var menuButton = document.querySelector('.menu-button');
  var mobileNav = document.getElementById('mobile-nav');

  function setMenu(open) {
    header.classList.toggle('is-menu-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  if (header && menuButton && mobileNav) {
    menuButton.addEventListener('click', function () {
      setMenu(!header.classList.contains('is-menu-open'));
    });

    // Close after picking a link, clicking elsewhere, or pressing Escape.
    mobileNav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setMenu(false);
    });

    document.addEventListener('click', function (event) {
      if (header.classList.contains('is-menu-open') && !header.contains(event.target)) {
        setMenu(false);
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && header.classList.contains('is-menu-open')) {
        setMenu(false);
        menuButton.focus();
      }
    });

    // The menu belongs to small screens only: reset it when the window gets wide.
    var desktop = window.matchMedia('(min-width: 992px)');
    var onWidthChange = function (event) {
      if (event.matches) setMenu(false);
    };
    if (desktop.addEventListener) desktop.addEventListener('change', onWidthChange);
    else if (desktop.addListener) desktop.addListener(onWidthChange);
  }

  /* ---------- Headline entrance: the big title rises in word by word ----------
     Each word of the title marked data-split goes in its own
     <span class="split-word">, and --i counts the words so each one starts
     a moment after the one before. A picture inside the title (the capsule
     on the homepage) takes its turn like a word. Screen readers get the
     title as one plain line instead of loose words. */
  var headline = document.querySelector('[data-split]');

  var splitWords = function (heading) {
    var plainTitle = document.createElement('span');
    plainTitle.className = 'sr-only';
    plainTitle.textContent = heading.textContent.replace(/\s+/g, ' ').trim();
    var count = 0;

    var wrapWords = function (parent) {
      [].slice.call(parent.childNodes).forEach(function (node) {
        if (node.nodeType === 1) {
          if (node.tagName === 'IMG') {
            // The picture is already on the page, so it is hidden without a
            // fade first; otherwise it would never rise in.
            node.style.transition = 'none';
            node.classList.add('split-word');
            node.style.setProperty('--i', count++);
            void node.offsetWidth;
            node.style.transition = '';
          } else {
            wrapWords(node);
          }
          return;
        }
        if (node.nodeType !== 3 || !node.nodeValue.trim()) return;

        // The spaces stay as they were, so the title wraps exactly as before.
        var words = document.createElement('span');
        words.setAttribute('aria-hidden', 'true');
        node.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (!part.trim()) {
            words.appendChild(document.createTextNode(part));
            return;
          }
          var word = document.createElement('span');
          word.className = 'split-word';
          word.style.setProperty('--i', count++);
          word.textContent = part;
          words.appendChild(word);
        });
        parent.replaceChild(words, node);
      });
    };

    wrapWords(heading);
    heading.insertBefore(plainTitle, heading.firstChild);
  };

  if (headline) {
    if (!reduceMotion) splitWords(headline);
    headline.classList.add('is-split');
  }

  /* ---------- Fade-up reveal on scroll ---------- */
  var revealItems = document.querySelectorAll('[data-reveal], [data-split]');

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealItems.forEach(function (item) {
      item.classList.add('is-visible');
    });
  } else {
    // On the first screen, whatever comes after the headline waits for its
    // words before rising in.
    if (headline) {
      revealItems.forEach(function (item) {
        var comesAfter = headline.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING;
        if (comesAfter && item.getBoundingClientRect().top < window.innerHeight) {
          item.classList.add('is-after-headline');
        }
      });
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });

    revealItems.forEach(function (item) {
      observer.observe(item);
    });
  }

  /* ---------- Topic tabs (Blog page) ----------
     The buttons above the post grid show the posts on one topic. The posts
     on screen fade out, then the chosen ones rise in one after another. */
  var topicTabs = document.querySelector('[data-topic-tabs]');
  var postGrid = document.querySelector('[data-post-grid]');

  if (topicTabs && postGrid) {
    var tabButtons = [].slice.call(topicTabs.querySelectorAll('[data-filter]'));
    var posts = [].slice.call(postGrid.querySelectorAll('[data-topic]'));
    var topicStatus = document.querySelector('[data-topic-status]');
    var canAnimate = !reduceMotion && typeof postGrid.animate === 'function';
    var running = [];
    var filterRun = 0;

    var stopRunning = function () {
      running.forEach(function (animation) {
        animation.cancel();
      });
      running = [];
    };

    // Shows a post straight away, without waiting for its scroll reveal.
    var revealNow = function (post) {
      if (post.classList.contains('is-visible')) return;
      post.style.transition = 'none';
      post.classList.add('is-visible');
      void post.offsetWidth;
      post.style.transition = '';
    };

    var showTopic = function (topic, topicName) {
      stopRunning();
      var shown = 0;

      posts.forEach(function (post) {
        post.hidden = topic !== 'all' && post.getAttribute('data-topic') !== topic;
        if (post.hidden) return;

        revealNow(post);
        if (canAnimate) {
          running.push(post.animate([
            { opacity: 0, transform: 'translate3d(0, 40px, 0)' },
            { opacity: 1, transform: 'none' }
          ], {
            duration: 800,
            delay: shown * 120,
            easing: 'cubic-bezier(.22, 1, .36, 1)',
            fill: 'backwards'
          }));
        }
        shown += 1;
      });

      if (topicStatus) {
        topicStatus.textContent = topic === 'all'
          ? 'Showing all ' + shown + ' posts.'
          : 'Showing ' + shown + (shown === 1 ? ' post' : ' posts') + ' about ' + topicName + '.';
      }
    };

    topicTabs.addEventListener('click', function (event) {
      var tab = event.target.closest('[data-filter]');
      if (!tab || tab.getAttribute('aria-pressed') === 'true') return;

      var topic = tab.getAttribute('data-filter');
      var topicName = tab.textContent.trim();
      var run = ++filterRun;

      tabButtons.forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === tab));
      });

      if (!canAnimate) {
        showTopic(topic, topicName);
        return;
      }

      // Fade out the posts on screen, from wherever they are right now (a
      // quick second click can land in the middle of an animation).
      var onScreen = posts.filter(function (post) {
        return !post.hidden;
      });
      var startOpacity = onScreen.map(function (post) {
        return getComputedStyle(post).opacity;
      });

      stopRunning();
      onScreen.forEach(function (post, index) {
        revealNow(post);
        running.push(post.animate(
          [{ opacity: startOpacity[index] }, { opacity: 0 }],
          { duration: 200, easing: 'ease-in', fill: 'forwards' }
        ));
      });

      window.setTimeout(function () {
        if (run === filterRun) showTopic(topic, topicName);
      }, 200);
    });
  }

  /* ---------- Back to top (every page) ----------
     The round button slides in from the right once the end of the page
     content comes into view (on the Blog, the end of the posts: the element
     marked data-back-to-top-from), and slides away again when the page title
     is back on screen. The ring around the arrow fills as the page scrolls
     down. */
  var backToTop = document.querySelector('[data-back-to-top]');
  var pageTitle = document.querySelector('main h1');
  var contentEnd = document.querySelector('[data-back-to-top-from]') || document.querySelector('main');

  if (backToTop && pageTitle && contentEnd) {
    var progressRing = backToTop.querySelector('[data-back-to-top-progress]');
    var ringLength = 2 * Math.PI * progressRing.r.baseVal.value;
    var buttonShown = false;
    var updateQueued = false;

    progressRing.style.strokeDasharray = ringLength + ' ' + ringLength;

    var updateBackToTop = function () {
      updateQueued = false;
      var headerHeight = header ? header.offsetHeight : 0;
      var titleOnScreen = pageTitle.getBoundingClientRect().bottom > headerHeight;
      var reachedEnd = contentEnd.getBoundingClientRect().bottom <= window.innerHeight;
      var maxScroll = root.scrollHeight - window.innerHeight;
      var progress = maxScroll > 0 ? Math.min(Math.max(window.scrollY / maxScroll, 0), 1) : 0;

      // Once it is in, it stays on the way back up until the title is back.
      if (titleOnScreen) buttonShown = false;
      else if (reachedEnd) buttonShown = true;

      backToTop.classList.toggle('is-shown', buttonShown);
      progressRing.style.strokeDashoffset = String(ringLength * (1 - progress));
    };

    var queueBackToTop = function () {
      if (updateQueued) return;
      updateQueued = true;
      window.requestAnimationFrame(updateBackToTop);
    };

    window.addEventListener('scroll', queueBackToTop, { passive: true });
    window.addEventListener('resize', queueBackToTop);
    // Picking a topic above the posts changes the page height.
    if ('ResizeObserver' in window) new ResizeObserver(queueBackToTop).observe(document.body);
    updateBackToTop();

    backToTop.addEventListener('click', function (event) {
      event.preventDefault();
      // Without smooth scrolling, the page still glides up unless the visitor
      // has asked their device to reduce motion (scroll-behavior in styles.css).
      if (lenis) lenis.scrollTo(0);
      else window.scrollTo(0, 0);

      // Keyboard users carry on from the top of the page.
      var homeLink = header && header.querySelector('.logo-link');
      if (homeLink) homeLink.focus({ preventScroll: true });
    });
  }

  /* ---------- Service pages: the service box stops in the middle of the screen ----------
     The box beside the work is sticky (styles.css). This works out where it
     stops: in the middle of the space under the header, a little higher if
     that would put it on top of the back-to-top button, or just under the
     header when the screen is too short for that. If the box can't fit on
     the screen at all, it scrolls with the page instead, so it's never cut
     off. Tablets and phones show the box above the work, without sticking. */
  var serviceAside = document.querySelector('[data-service-aside]');

  if (serviceAside) {
    var placeServiceAside = function () {
      var headerHeight = header ? header.offsetHeight : 0;
      var boxHeight = serviceAside.offsetHeight;
      // Room the back-to-top button takes at the bottom of the screen, plus a gap
      var buttonSpace = backToTop
        ? backToTop.offsetHeight + (parseFloat(getComputedStyle(backToTop).bottom) || 0) + 16
        : 16;
      var middle = headerHeight + (window.innerHeight - headerHeight - boxHeight) / 2;
      var clearOfButton = window.innerHeight - buttonSpace - boxHeight;
      var top = Math.max(headerHeight + 16, Math.min(middle, clearOfButton));
      serviceAside.style.setProperty('--aside-top', Math.round(top) + 'px');
      serviceAside.classList.toggle('is-unstuck', top + boxHeight > window.innerHeight - 16);
    };

    if ('ResizeObserver' in window) new ResizeObserver(placeServiceAside).observe(serviceAside);
    window.addEventListener('resize', placeServiceAside);
    placeServiceAside();
  }

  /* ---------- Showreel video dialog ---------- */
  var modal = document.getElementById('showreel-modal');
  var openButton = document.querySelector('[data-showreel-open]');

  if (modal && openButton && typeof modal.showModal === 'function') {
    var video = modal.querySelector('video');
    var closeButton = modal.querySelector('[data-showreel-close]');

    openButton.addEventListener('click', function () {
      modal.showModal();
      if (video) {
        var playing = video.play();
        if (playing && playing.catch) playing.catch(function () {});
      }
    });

    closeButton.addEventListener('click', function () {
      modal.close();
    });

    // A click on the dark backdrop lands on the dialog element itself.
    modal.addEventListener('click', function (event) {
      if (event.target === modal) modal.close();
    });

    modal.addEventListener('close', function () {
      if (video) video.pause();
      openButton.focus();
    });
  }

  /* ---------- Newsletter forms (footer, and the card on the Blog page) ----------
     Front end only: nothing is sent anywhere yet. Connect them to a mailing
     service (Mailchimp, Kit, Formspree...) before collecting real sign-ups. */
  document.querySelectorAll('[data-newsletter]').forEach(function (form) {
    var emailInput = form.querySelector('input[type="email"]');
    var message = form.querySelector('.form-message');

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      if (!emailInput.value || !emailInput.checkValidity()) {
        message.textContent = 'Please enter a valid email address.';
        message.classList.add('is-error');
        emailInput.focus();
        return;
      }

      message.textContent = 'Thanks! You’re on the list.';
      message.classList.remove('is-error');
      form.reset();
    });
  });

  /* ---------- Contact form (Contact page) ----------
     There is no server yet, so "Send message" checks the form, then opens
     the visitor's email app with the message already written. To receive
     messages without that step, connect a form service (Formspree, Basin...)
     and send the form there instead. Without JavaScript, the browser falls
     back to the form's own mailto: action. */
  var contactForm = document.querySelector('[data-contact-form]');

  if (contactForm) {
    var contactMessage = contactForm.querySelector('.form-message');
    var studioEmail = contactForm.getAttribute('action').replace(/^mailto:/, '');

    // The script shows its own messages instead of the browser's.
    contactForm.noValidate = true;

    var fieldNamed = function (name) {
      return contactForm.elements.namedItem(name);
    };

    var valueOf = function (name) {
      return fieldNamed(name).value.trim();
    };

    var showContactMessage = function (text, isError) {
      contactMessage.textContent = text;
      contactMessage.classList.toggle('is-error', isError);
    };

    // Remove the red outline as soon as a field is changed.
    contactForm.addEventListener('input', function (event) {
      event.target.removeAttribute('aria-invalid');
    });

    contactForm.addEventListener('submit', function (event) {
      event.preventDefault();

      var checks = [
        { field: fieldNamed('name'), ok: valueOf('name') !== '', text: 'Please add your name.' },
        { field: fieldNamed('email'), ok: valueOf('email') !== '' && fieldNamed('email').checkValidity(), text: 'Please enter a valid email address.' },
        { field: fieldNamed('details'), ok: valueOf('details') !== '', text: 'Please tell us a little about your project.' }
      ];
      var firstProblem = null;

      checks.forEach(function (check) {
        if (check.ok) {
          check.field.removeAttribute('aria-invalid');
        } else {
          check.field.setAttribute('aria-invalid', 'true');
          if (!firstProblem) firstProblem = check;
        }
      });

      if (firstProblem) {
        showContactMessage(firstProblem.text, true);
        firstProblem.field.focus();
        return;
      }

      var needs = [].map.call(contactForm.querySelectorAll('[name="needs"]:checked'), function (box) {
        return box.value;
      });
      var lines = ['Name: ' + valueOf('name'), 'Email: ' + valueOf('email')];
      if (needs.length) lines.push('Looking for: ' + needs.join(', '));
      if (valueOf('budget')) lines.push('Budget: ' + valueOf('budget'));
      lines.push('', valueOf('details'));

      var mailto = 'mailto:' + studioEmail +
        '?subject=' + encodeURIComponent('New project from ' + valueOf('name')) +
        '&body=' + encodeURIComponent(lines.join('\n').replace(/\n/g, '\r\n'));

      // The address in the message opens the same email, in case the email
      // app doesn't open by itself.
      var link = document.createElement('a');
      link.href = mailto;
      link.textContent = studioEmail;
      showContactMessage('Your email app should open with your message ready to send. Nothing happened? Write to ', false);
      contactMessage.appendChild(link);
      contactMessage.appendChild(document.createTextNode('.'));
      link.click();
    });
  }

  /* ---------- Copy buttons (the email address on the Contact page) ----------
     The button copies the text in its data-copy, and "Copied!" shows for two
     seconds. Where the browser blocks the clipboard, a hidden text box is
     copied instead. */
  var copyWithTextBox = function (text, button) {
    var box = document.createElement('textarea');
    box.value = text;
    box.setAttribute('readonly', '');
    box.style.position = 'fixed';
    box.style.top = '0';
    box.style.opacity = '0';
    document.body.appendChild(box);
    box.select();
    var copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (error) {
      copied = false;
    }
    document.body.removeChild(box);
    button.focus({ preventScroll: true });
    return copied;
  };

  document.querySelectorAll('[data-copy]').forEach(function (button) {
    var note = button.parentNode.querySelector('[data-copy-note]');
    var hideTimer = null;
    var clearTimer = null;

    var showNote = function (text) {
      if (!note) return;
      clearTimeout(hideTimer);
      clearTimeout(clearTimer);
      note.textContent = text;
      note.classList.add('is-shown');
      hideTimer = setTimeout(function () {
        note.classList.remove('is-shown');
        // Empties the note once it has faded out
        clearTimer = setTimeout(function () {
          note.textContent = '';
        }, 300);
      }, 2000);
    };

    button.addEventListener('click', function () {
      var text = button.getAttribute('data-copy');
      var tryTextBox = function () {
        showNote(copyWithTextBox(text, button) ? 'Copied!' : 'Couldn’t copy');
      };

      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () {
          showNote('Copied!');
        }, tryTextBox);
      } else {
        tryTextBox();
      }
    });
  });

  /* ---------- Current year in the footer ---------- */
  document.querySelectorAll('[data-year]').forEach(function (item) {
    item.textContent = String(new Date().getFullYear());
  });
})();

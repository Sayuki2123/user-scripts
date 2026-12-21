// ==UserScript==
// @name         巴哈姆特 - 稍後觀看
// @namespace    Sayuki2123
// @version      1.1.2
// @description  在哈拉區加入稍後觀看的功能
// @author       Sayuki2123
// @homepage     https://github.com/Sayuki2123/user-scripts/tree/main/Bahamut#稍後觀看
// @supportURL   https://github.com/Sayuki2123/user-scripts/issues
// @match        https://*.gamer.com.tw/*
// @icon         https://i2.bahamut.com.tw/favicon.svg
// @grant        GM_setValue
// @grant        GM_getValue
// @run-at       document-end
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  const navType = {
    mainNav: 1,
    globalNav: 2
  };

  const wlState = {
    isObserving: false,
    popoverId: 'watchLaterList',
    noticeBtnClass: {
      [navType.mainNav]: '.main-nav__item.notification',
      [navType.globalNav]: '.group\\/notice-trigger'
    }
  };

  if (document.querySelector('.main-nav')) {
    init(navType.mainNav, '.bahamut-now');

  } else if (document.getElementById('global-nav')) {
    init(navType.globalNav, '.profile');
  }

  if (location.hostname === 'forum.gamer.com.tw' && /(?=.*bsn)(?=.*[^b]snA?)/.test(location.search)) {
    addAddToListButton();
    startObserver();
  }

  // main program end

  function init(navbarType, targetSelector) {
    if (document.querySelector(targetSelector)) {
      _init(navbarType);

      return;
    }

    const observer = new MutationObserver(() => {
      if (document.querySelector(targetSelector)) {
        observer.disconnect();
        _init(navbarType);
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    function _init() {
      addNavbarItems(navbarType);
      addWatchLaterList();
      addStyle();
    }
  }

  function addNavbarItems(navbarType) {
    const navBtn = document.createElement('li');
    navBtn.className = 'main-nav__item watchlater';
    navBtn.insertAdjacentHTML(
      'beforeend', `
      <button class="main-nav__btn wl-nav__btn">
          <span class="tool__icon icon-watchlater wl-icon"></span>
          <span class="text-tooltip wl-tooltip">稍後觀看</span>
      </button>
    `);

    const popover = document.createElement('div');
    popover.id = wlState.popoverId;
    popover.className = 'member-service watchlater-popover';
    popover.style.display = 'none';

    const noticeBtn = document.querySelector(wlState.noticeBtnClass[navbarType]);
    noticeBtn.parentNode.insertBefore(navBtn, noticeBtn.nextSibling);
    noticeBtn.parentNode.parentNode.append(popover);

    navBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      unsafeWindow.$('.member-service:not(.watchlater-popover)').slideUp('fast');

      if (popover.classList.contains('is-active')) {
        hidePopover();
      } else {
        showPopover();
      }

      function showPopover() {
        document.body.addEventListener('click', hideWatchLaterList, true);

        navBtn.classList.add('is-active');
        popover.classList.add('is-active');

        unsafeWindow.$(popover).slideDown('fast');
      }

      function hidePopover() {
        document.body.removeEventListener('click', hideWatchLaterList, true);

        navBtn.classList.remove('is-active');
        popover.classList.remove('is-active');

        unsafeWindow.$(popover).slideUp('fast');
      }

      function hideWatchLaterList(event) {
        if (navBtn.contains(event.target) || popover.contains(event.target)) {
          return;
        }

        hidePopover();
      }
    });
  }

  function addWatchLaterList() {
    const data = getData();
    const container = document.createElement('ul');

    container.className = 'member-service__wrapper wl-list';

    for (const [key, itemInfo] of Object.entries(data)) {
      container.insertAdjacentHTML('beforeend', createItem(key, itemInfo));
    }

    container.insertAdjacentHTML('beforeend', '<li class="wl-item__tmp"><div class="wl-item__sort-effect"></div></li>');
    container.addEventListener('click', (event) => {
      if (!event.target.classList?.contains('wl-item__delete-btn')) {
        return;
      }

      const link = event.target.parentNode.nextElementSibling;

      const deleteFromList = () => {
        const currentItem = event.target.closest('.wl-item');
        const { [currentItem.dataset.id]: _, ...data } = getData();

        setData(data);
        currentItem.remove();

        console.log(`[稍後觀看] 已從列表刪除 - ${link.title} ${link.href}`);
      };

      if (event.shiftKey) {
        event.stopImmediatePropagation();
        deleteFromList();

        return;
      }

      unsafeWindow.Dialogify.confirm(`
        ${link.title}
        <br><br>
        <span class="is-error">確定要刪除嗎?</span>
      `, {
        ok: deleteFromList,
        dialogOptions: {
          dialog: {
            style: { 'font-size': '16px' },
            className: 'TOP-msg',
            contentClassName: 'text-center'
          }
        }
      });
    });

    document.getElementById(wlState.popoverId).append(container);
    addSortEvent(container, container.lastElementChild, '.wl-item');

    function addSortEvent(container, tempElement, itemSelector) {
      const currentState = {
        item: null,
        target: null,
        offsetX: 0,
        offsetY: 0,
        hasMoved: false
      };

      container.addEventListener('mousedown', mouseDown);

      function mouseDown(event) {
        event.preventDefault();

        if (event.buttons > 1 || currentState.item != null) {
          return;
        }

        currentState.item = event.target.closest(itemSelector);

        if (currentState.item == null) {
          return;
        }

        currentState.offsetX = event.offsetX;
        currentState.offsetY = event.offsetY;
        currentState.hasMoved = false;

        document.addEventListener('mouseup', mouseUp);
        document.addEventListener('mousemove', mouseMove);
        container.addEventListener('mouseover', mouseOver);
        container.addEventListener('mouseout', mouseOut);
      }

      function mouseUp() {
        document.removeEventListener('mouseup', mouseUp);
        document.removeEventListener('mousemove', mouseMove);
        container.removeEventListener('mouseover', mouseOver);
        container.removeEventListener('mouseout', mouseOut);

        if (currentState.hasMoved) {
          sortList();
        }

        currentState.item?.removeAttribute('style');
        currentState.item = null;

        setTargetStyle(false, false);
      }

      function mouseMove(event) {
        if (currentState.item == null) {
          return;
        }

        if (!currentState.hasMoved) {
          if (
            Math.abs(event.offsetX - currentState.offsetX) < 5
            && Math.abs(event.offsetY - currentState.offsetY) < 5
          ) {
            return;
          }

          currentState.hasMoved = true;
          tempElement.append(currentState.item);
        }

        currentState.item.style.left = `${event.clientX - currentState.offsetX}px`;
        currentState.item.style.top = `${event.clientY - currentState.offsetY}px`;
      }

      function mouseOver(event) {
        if (currentState.item == null) {
          return;
        }

        currentState.target = event.target.closest(itemSelector);

        if (currentState.target == null || currentState.target == currentState.item) {
          return;
        }

        setTargetStyle(true, false);
      }

      function mouseOut() {
        if (currentState.item == null) {
          return;
        }

        setTargetStyle(false, true);
      }

      function setTargetStyle(isTarget, isTemp) {
        const className = 'sort-target';

        if (isTarget) {
          currentState.target?.classList.add(className);
        } else {
          currentState.target?.classList.remove(className);
          currentState.target = null;
        }

        if (isTemp) {
          tempElement.classList.add(className);
        } else {
          tempElement.classList.remove(className);
        }
      }

      function sortList() {
        container.insertBefore(currentState.item, currentState.target ?? container.lastElementChild);

        const orignalData = getData();
        const keys = Array.from(container.querySelectorAll(itemSelector)).map((item) => item.dataset.id);
        const newData = Object.entries(orignalData).sort(([a], [b]) => {
          const idx1 = keys.indexOf(a);
          const idx2 = keys.indexOf(b);

          return (idx1 - idx2);
        });

        setData(Object.fromEntries(newData));
      }
    }
  }

  function addAddToListButton() {
    const toolbar = document.querySelector('.c-menu__scrolldown > .toolbar');

    toolbar.insertAdjacentHTML('beforeend', '<a><i class="fa fa-tag" aria-hidden="true"></i>稍後觀看</a>');
    toolbar.lastElementChild.addEventListener('click', (event) => {
      event.preventDefault();

      const data = getData();
      const { bsn, sn, key } = getSn();

      if (Object.prototype.hasOwnProperty.call(data, key)) {
        showMessage('已經在稍後觀看了!');

        return;
      }

      const itemInfo = {
        title: document.title.substring(0, document.title.length - 11),
        type: location.pathname.match(/\w+(?=\.php)/)[0],
        bsn: bsn,
        sn: sn,
        floor: 1
      };

      data[key] = itemInfo;
      setData(data);

      document.querySelector('.wl-item__tmp')?.insertAdjacentHTML('beforebegin', createItem(key, itemInfo));

      startObserver();
      showMessage('已加入至稍後觀看');
    });
  }

  function startObserver() {
    if (wlState.isObserving) {
      return;
    }

    const { key } = getSn();

    if (!Object.prototype.hasOwnProperty.call(getData(), key)) {
      return;
    }

    wlState.isObserving = true;

    const rangeHeight = 10;
    const topY = 240;
    const BottomY = window.innerHeight - topY - rangeHeight;

    const observer = new IntersectionObserver(recordFloor, {
      rootMargin: `-${topY}px 0px -${BottomY}px 0px`
    });

    document.querySelectorAll('.c-user__avatar').forEach((card) => observer.observe(card));

    function recordFloor(entries) {
      const entry = entries.find((e) => e.isIntersecting);
      const floor = entry?.target.closest('.c-section')?.querySelector('.floor')?.dataset.floor;

      if (floor == null) {
        return;
      }

      const data = getData();

      if (!Object.prototype.hasOwnProperty.call(data, key)) {
        return;
      }

      data[key].floor = parseInt(floor) || 1;
      setData(data);
    }
  }

  function createItem(key, itemInfo) {
    const [title, board] = itemInfo.title.split('@');

    return (`
      <li class="member-service__item wl-item" data-id="${key}">
        <div class="wl-item__sort-effect"></div>
        <div class="member-service__toolbar wl-item__toolbar">
          <button type="button" class="tool__icon icon-closed wl-icon wl-item__delete-btn" title="刪除 (按住 Shift 直接刪除)"></button>
        </div>
        <a class="member-service__content wl-item__link"
           href="//forum.gamer.com.tw/${itemInfo.type}.php?bsn=${itemInfo.bsn}&sn${itemInfo.type === 'C' ? 'A' : ''}=${itemInfo.sn}&to=${itemInfo.floor}"
           title="${itemInfo.title}">
          <div class="member-service__msg wl-item__title">${title}</div>
          <span class="member-service__time wl-item__board">${board}</span>
        </a>
      </li>
    `);
  }

  function setData(data) {
    GM_setValue('forumWatchLater', JSON.stringify(data));
  }

  function getData() {
    return JSON.parse(GM_getValue('forumWatchLater', '{}'));
  }

  function getSn() {
    const bsn = parseInt(location.search.match(/(?<=bsn=)\d+/)[0]);
    const sn = parseInt(location.search.match(/(?<=[^b]snA?=)\d+/)[0]);

    return {
      bsn: bsn,
      sn: sn,
      key: `${bsn}_${sn}`
    };
  }

  function showMessage(msg) {
    if ('toastr' in unsafeWindow) {
      unsafeWindow.toastr.success(msg, null, { timeOut: 2000, positionClass: 'toast-top-center' });
    } else {
      unsafeWindow.Dialogify.alert(`<p class="dialogify__content-box text-center">${msg}</p>`);
    }
  }

  function addStyle() {
    const watchLaterIcon = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800px" height="800px" viewBox="0 0 24 24" fill="none"><path d="M23 12C23 18.0751 18.0751 23 12 23C5.92487 23 1 18.0751 1 12C1 5.92487 5.92487 1 12 1C18.0751 1 23 5.92487 23 12ZM3.00683 12C3.00683 16.9668 7.03321 20.9932 12 20.9932C16.9668 20.9932 20.9932 16.9668 20.9932 12C20.9932 7.03321 16.9668 3.00683 12 3.00683C7.03321 3.00683 3.00683 7.03321 3.00683 12Z" fill="#0F0F0F"/><path d="M12 5C11.4477 5 11 5.44771 11 6V12.4667C11 12.4667 11 12.7274 11.1267 12.9235C11.2115 13.0898 11.3437 13.2343 11.5174 13.3346L16.1372 16.0019C16.6155 16.278 17.2271 16.1141 17.5032 15.6358C17.7793 15.1575 17.6155 14.5459 17.1372 14.2698L13 11.8812V6C13 5.44772 12.5523 5 12 5Z" fill="#0F0F0F"/></svg>')}`;
    const style = document.createElement('style');

    style.id = 'watchLaterStyle';
    style.textContent = `
      .main-nav__item.watchlater {
        list-style: none;
      }

      .main-nav__btn.wl-nav__btn {
        position: relative;
        display: flex;
        height: 100%;
        padding: 4px 8px;
        align-items: center;
        background-color: transparent;
        outline: none;

        &:hover {
          background-color: var(--primary-light);
        }
      }

      .tool__icon.wl-icon {
        width: 1.5rem;
        height: 1.5rem;
        background-color: #F7F7F7;
        mask-position: center;
        mask-repeat: no-repeat;
        mask-size: contain;

        &.icon-watchlater {
          mask-image: url(${watchLaterIcon});
        }

        &.icon-closed {
          mask-image: url(https://i2.bahamut.com.tw/icon/icon_X.svg);
        }

        .wl-nav__btn:hover > & {
          background-color: #FFFFFF;
        }
      }

      .text-tooltip.wl-tooltip {
        position: absolute;
        bottom: -8px;
        left: 50%;
        padding: 5px 7px;
        font-size: 0.75rem;
        line-height: 1.5;
        white-space: nowrap;
        background: var(--f1-bg);
        border: 1px solid var(--primary-border);
        border-radius: 4px;
        visibility: hidden;
        transform: translate(-50%, 100%);

        &::after {
          position: absolute;
          top: -5px;
          left: 50%;
          border-width: 0 5px 5px;
          border-color: transparent transparent var(--f1-bg);
          transform: translateX(-50%);
          content: "";
        }

        .watchlater:not(.is-active) > .wl-nav__btn:hover > & {
          display: block !important;
          opacity: 1 !important;
          visibility: visible !important;
        }
      }

      .member-service.watchlater-popover {
        position: absolute;
        top: 100%;
        right: 0;
        width: auto;
        max-width: max(25%, 360px);
        padding: 0;
        background: var(--f1-bg);
        border-radius: 0 0 8px 8px;
      }

      .member-service__wrapper.wl-list {
        display: flex;
        max-height: min(100vh - 90px, 685px);
        padding: 4px 8px;
        flex-direction: column;
        gap: 4px;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-color: var(--tertiary-text) var(--secondary-border);
      }

      .member-service__item.wl-item {
        position: relative;
        padding: 4px;
        background: none;
        border-bottom: 1px dotted;
        border-radius: 0;

        &:has(+ .wl-item__tmp:not(.sort-target)) {
          border-bottom: none;
        }

        &:not(.sort-target):hover {
          background-color: var(--primary-highline-bg, rgba(17, 170, 193, 0.2));
          border-radius: 4px;
        }
      }

      .wl-item__sort-effect {
        display: none;
        height: 44px;
        margin-bottom: 8px;
        border: 1px dashed var(--primary-light);

        .sort-target > & {
          display: block;
        }
      }

      .member-service__toolbar.wl-item__toolbar {
        position: absolute;
        top: 0;
        right: 0;
        padding: 4px;
        line-height: 100%;
        background: transparent;
        border: none;
        visibility: hidden;

        .wl-item:not(.sort-target):hover > & {
          visibility: visible;
        }
      }

      .tool__icon.wl-icon.wl-item__delete-btn {
        width: 18px;
        height: 18px;
        background-color: var(--warning);

        &:hover {
          filter: contrast(3);
        }
      }

      .member-service__content.wl-item__link {
        display: flex;
        flex-direction: column;

        .wl-item.sort-target > & {
          pointer-events: none;
        }
      }

      .member-service__msg.wl-item__title {
        margin-right: 1em;
        color: var(--secondary-text);
        font-size: 14px;
        text-wrap: nowrap;
        text-overflow: ellipsis;
        line-height: 20px;
        overflow: hidden;
      }

      .member-service__time.wl-item__board {
        margin-left: auto;
        color: var(--quaternary-text);
        font-size: 12px;
      }

      .wl-item__tmp {
        padding: 0 8px;

        & > .wl-item {
          position: fixed;
          border: 1px dashed;
          border-radius: 4px;
          cursor: move;
          pointer-events: none;
        }

        & > .wl-item > .wl-item__link > .wl-item__title {
          color: var(--warning);
        }
      }
    `;

    document.body.append(style);
  }
})();

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Minimal standards-compliant DOM mock tailored for X's DOM structure & selectors
class MockElement {
  constructor(tagName, attrs = {}, children = []) {
    this.nodeType = 1;
    this.tagName = tagName.toUpperCase();
    this.attributes = new Map();
    this.style = {};
    this._computedColor = '';
    this._computedFill = '';
    this.parentElement = null;
    this.children = [];
    this._text = '';

    for (const [k, v] of Object.entries(attrs)) {
      if (k === '_text') {
        this._text = String(v);
      } else if (k === '_computedColor') {
        this._computedColor = String(v);
      } else if (k === '_computedFill') {
        this._computedFill = String(v);
      } else if (k === 'styleColor') {
        this.style.color = String(v);
      } else {
        this.attributes.set(k, String(v));
      }
    }

    for (const child of children) {
      this.appendChild(child);
    }
  }

  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  replaceChildren(...newChildren) {
    for (const c of this.children) c.parentElement = null;
    this.children = [];
    for (const c of newChildren) this.appendChild(c);
  }

  get textContent() {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  setAttribute(name, val) {
    this.attributes.set(name, String(val));
  }

  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }

  hasAttribute(name) {
    return this.attributes.has(name);
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  contains(other) {
    let cur = other;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  matches(selector) {
    const parts = splitTopLevelCommas(selector);
    if (parts.length > 1) {
      return parts.some((p) => this.matchesSingle(p.trim()));
    }
    return this.matchesSingle(selector.trim());
  }

  matchesSingle(sel) {
    if (!sel) return false;
    // Parse optional tag name + one or more [attr...] predicates
    const tagMatch = sel.match(/^([a-zA-Z0-9_-]+)/);
    let rest = sel;
    if (tagMatch) {
      if (this.tagName !== tagMatch[1].toUpperCase()) return false;
      rest = sel.slice(tagMatch[1].length);
    }
    const attrRe = /\[([a-zA-Z0-9_-]+)(?:(\^=|\$=|=)"([^"]*)")?\]/g;
    let m;
    let consumed = 0;
    while ((m = attrRe.exec(rest)) !== null) {
      consumed += m[0].length;
      const [, attr, op, expected] = m;
      const actual = this.getAttribute(attr);
      if (actual === null) return false;
      if (op === '=' && actual !== expected) return false;
      if (op === '^=' && !actual.startsWith(expected)) return false;
      if (op === '$=' && !actual.endsWith(expected)) return false;
    }
    return consumed === rest.length;
  }

  closest(selector) {
    let cur = this;
    while (cur && cur.nodeType === 1) {
      if (cur.matches(selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  querySelectorAll(selector) {
    const out = [];
    function visit(node) {
      for (const child of node.children) {
        if (child.matches(selector)) out.push(child);
        visit(child);
      }
    }
    visit(this);
    return out;
  }

  querySelector(selector) {
    const all = this.querySelectorAll(selector);
    return all[0] || null;
  }
}

function splitTopLevelCommas(sel) {
  const res = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < sel.length; i++) {
    if (sel[i] === '[') depth++;
    else if (sel[i] === ']') depth--;
    else if (sel[i] === ',' && depth === 0) {
      res.push(sel.slice(start, i));
      start = i + 1;
    }
  }
  res.push(sel.slice(start));
  return res;
}

function h(tag, attrs, children) {
  return new MockElement(tag, attrs || {}, children || []);
}

// Install window.getComputedStyle mock before loading modules
globalThis.window = globalThis;
globalThis.getComputedStyle = (el) => ({
  color: el._computedColor || el.style?.color || 'rgb(29, 155, 240)',
  fill: el._computedFill || el.getAttribute('fill') || ''
});

const defaults = require('../src/defaults.js');
globalThis.BBRDefaults = defaults;
const interceptor = require('../src/page-interceptor.js');
const content = require('../src/content.js');

// Helper builders for realistic X badges & tweet cells
function makeBlueBadgeSvg() {
  return h('svg', { 'data-testid': 'icon-verified', _computedColor: 'rgb(29, 155, 240)' }, [
    h('g', {}, [h('path', { d: 'M12...' })])
  ]);
}

function makeGoldBadgeSvg() {
  return h('svg', { 'data-testid': 'icon-verified' }, [
    h('g', {}, [
      h('linearGradient', { id: '5-a' }),
      h('path', { fill: 'url(#5-a)', d: 'M13...' })
    ])
  ]);
}

function makeGreyBadgeSvg() {
  return h('svg', { 'data-testid': 'icon-verified', _computedColor: 'rgb(130, 154, 171)' }, [
    h('g', {}, [h('path', { fill: '#829aab', d: 'M12...' })])
  ]);
}

function makeUserNameBlock(handle, displayName, badgeType, useAnchors = true) {
  const badgeNodes =
    badgeType === 'blue'
      ? [makeBlueBadgeSvg()]
      : badgeType === 'gold'
        ? [makeGoldBadgeSvg()]
        : badgeType === 'grey'
          ? [makeGreyBadgeSvg()]
          : [];

  if (useAnchors) {
    return h('div', { 'data-testid': 'User-Name' }, [
      h('a', { href: '/' + handle }, [
        h('span', { _text: displayName }),
        ...badgeNodes
      ]),
      h('a', { href: '/' + handle }, [
        h('span', { _text: '@' + handle })
      ])
    ]);
  }
  // Quoted tweet style: no <a> tags inside div[role="link"], just spans!
  return h('div', { 'data-testid': 'User-Name' }, [
    h('div', {}, [h('span', { _text: displayName }), ...badgeNodes]),
    h('div', {}, [h('span', { _text: '@' + handle })])
  ]);
}

function makeTweetCell({
  handle,
  displayName = 'User',
  badge = 'none',
  quote = null,
  retweeter = null
}) {
  const articleChildren = [];

  if (retweeter) {
    const rtBadge = retweeter.domBadge === 'blue' ? [makeBlueBadgeSvg()] : [];
    articleChildren.push(
      h('a', { href: '/' + retweeter.handle }, [
        h('span', { 'data-testid': 'socialContext', _text: (retweeter.name || retweeter.handle) + 'さんがリポストしました' }, rtBadge)
      ])
    );
  }

  articleChildren.push(makeUserNameBlock(handle, displayName, badge, true));
  articleChildren.push(h('div', { 'data-testid': 'tweetText', _text: 'テスト投稿本文' }));

  if (quote) {
    articleChildren.push(
      h('div', { role: 'link' }, [
        makeUserNameBlock(quote.handle, quote.displayName || 'Quoted', quote.badge || 'none', false),
        h('div', { 'data-testid': 'tweetText', _text: '引用元の本文' })
      ])
    );
  }

  const article = h('article', { 'data-testid': 'tweet' }, articleChildren);
  const cell = h('div', { 'data-testid': 'cellInnerDiv' }, [article]);
  return { cell, article };
}

test('1. Manifest, icons, manuals, Buy Me a Coffee links, and JS integrity', () => {
  const rootDir = path.resolve(__dirname, '..');
  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(defaults.SUPPORT_URL, 'https://buymeacoffee.com/hmkz');

  for (const size of ['16', '32', '48', '128']) {
    const iconPath = path.join(rootDir, manifest.icons[size]);
    assert.ok(fs.existsSync(iconPath), `Missing icon ${iconPath}`);
    const buf = fs.readFileSync(iconPath);
    // Check PNG magic bytes & IHDR width/height
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(buf.readUInt32BE(16), Number(size));
    assert.equal(buf.readUInt32BE(20), Number(size));
  }

  for (const rel of ['src/popup.html', 'src/manual.html', 'docs/MANUAL.md', 'README.md']) {
    const full = path.join(rootDir, rel);
    assert.ok(fs.existsSync(full), `Missing ${rel}`);
    const txt = fs.readFileSync(full, 'utf8');
    assert.ok(txt.includes('https://buymeacoffee.com/hmkz'), `Missing Buy Me a Coffee URL in ${rel}`);
  }
});

test('2. Handle normalization handles @handles, URLs, status links, and reserved routes', () => {
  assert.equal(defaults.normalizeHandle('@BlueUser_123'), 'blueuser_123');
  assert.equal(defaults.normalizeHandle('https://x.com/OfficialCorp/status/19000001?s=20'), 'officialcorp');
  assert.equal(defaults.normalizeHandle('twitter.com/Allowed_Friend'), 'allowed_friend');
  assert.equal(defaults.normalizeHandle('https://x.com/home'), null);
  assert.equal(defaults.normalizeHandle('https://x.com/notifications'), null);
  assert.equal(defaults.normalizeHandle('https://x.com/search?q=test'), null);
  assert.equal(defaults.normalizeHandle('@invalid-hyphen-handle'), null);
});

test('3. SVG badge classifier distinguishes Blue, Gold, and Grey badges accurately', () => {
  assert.equal(content.classifyVerifiedSvg(makeBlueBadgeSvg()), 'blue');
  assert.equal(content.classifyVerifiedSvg(makeGoldBadgeSvg()), 'gold');
  assert.equal(content.classifyVerifiedSvg(makeGreyBadgeSvg()), 'grey');
});

test('4. GraphQL parser extracts legacy, 2025+ core/verification, and typeahead users while ignoring user_mentions', () => {
  const sampleGraphql = {
    data: {
      home: {
        home_timeline_urt: {
          instructions: [
            {
              entries: [
                {
                  // Legacy user shape (paid blue, not followed)
                  user_results: {
                    result: {
                      __typename: 'User',
                      is_blue_verified: true,
                      legacy: {
                        screen_name: 'ZombieAccount1',
                        name: 'Zombie 1',
                        following: false,
                        verified: false
                      }
                    }
                  }
                },
                {
                  // Newer core + verification + relationship_perspectives shape (Business gold)
                  user_results: {
                    result: {
                      __typename: 'User',
                      is_blue_verified: true,
                      core: {
                        screen_name: 'Sony',
                        name: 'Sony Official'
                      },
                      verification: {
                        is_blue_verified: true,
                        verified_type: 'Business'
                      },
                      relationship_perspectives: {
                        following: true
                      }
                    }
                  }
                },
                {
                  // Government grey account
                  user_results: {
                    result: {
                      __typename: 'User',
                      is_blue_verified: false,
                      legacy: {
                        screen_name: 'GovAgencyJP',
                        name: 'Gov JP',
                        verified_type: 'Government',
                        following: false
                      }
                    }
                  }
                },
                {
                  // Tweet user_mentions entity (must NOT be misclassified as a User record)
                  entities: {
                    user_mentions: [
                      {
                        id_str: '999',
                        name: 'Mentioned Only',
                        screen_name: 'MentionedOnlyUser',
                        indices: [0, 18]
                      }
                    ]
                  }
                }
              ]
            }
          ]
        }
      },
      // Search typeahead format
      users: [
        {
          screen_name: 'TypeaheadBlue',
          name: 'TA Blue',
          ext_is_blue_verified: true,
          social_context: { following: true }
        }
      ]
    }
  };

  const extracted = interceptor.collectUsersFromJson(sampleGraphql);
  const byHandle = new Map(extracted.map((u) => [u.handle, u]));

  assert.equal(byHandle.get('zombieaccount1')?.badge, 'blue');
  assert.equal(byHandle.get('zombieaccount1')?.following, false);

  assert.equal(byHandle.get('sony')?.badge, 'gold');
  assert.equal(byHandle.get('sony')?.following, true);

  assert.equal(byHandle.get('govagencyjp')?.badge, 'grey');
  assert.equal(byHandle.get('typeaheadblue')?.badge, 'blue');
  assert.equal(byHandle.get('typeaheadblue')?.following, true);

  assert.equal(byHandle.has('mentionedonlyuser'), false);
});

test('5. Default filtering rules: hides all Blue badges, shows Gold/Grey, allows Whitelist, toggles Gold', () => {
  content._setSettingsForTest({
    enabled: true,
    hideBlue: true,
    hideGold: false,
    hideGrey: false,
    allowFollowing: false,
    whitelist: ['trusted_blue']
  });

  const normalTweet = makeTweetCell({ handle: 'normal_user', badge: 'none' });
  const blueTweet = makeTweetCell({ handle: 'spam_blue', badge: 'blue' });
  const goldTweet = makeTweetCell({ handle: 'corp_gold', badge: 'gold' });
  const greyTweet = makeTweetCell({ handle: 'gov_grey', badge: 'grey' });
  const whitelistedBlueTweet = makeTweetCell({ handle: 'trusted_blue', badge: 'blue' });

  content.processCellInnerDiv(normalTweet.cell);
  content.processCellInnerDiv(blueTweet.cell);
  content.processCellInnerDiv(goldTweet.cell);
  content.processCellInnerDiv(greyTweet.cell);
  content.processCellInnerDiv(whitelistedBlueTweet.cell);

  assert.equal(normalTweet.cell.getAttribute('data-bbr-hidden'), null);
  assert.equal(blueTweet.cell.getAttribute('data-bbr-hidden'), 'true');
  assert.equal(goldTweet.cell.getAttribute('data-bbr-hidden'), null);
  assert.equal(greyTweet.cell.getAttribute('data-bbr-hidden'), null);
  assert.equal(whitelistedBlueTweet.cell.getAttribute('data-bbr-hidden'), null);

  // Now toggle hideGold ON -> goldTweet must hide immediately; whitelisted gold must still stay visible!
  const whitelistedGold = makeTweetCell({ handle: 'trusted_blue', badge: 'gold' });
  content._setSettingsForTest({
    enabled: true,
    hideBlue: true,
    hideGold: true,
    hideGrey: false,
    allowFollowing: false,
    whitelist: ['trusted_blue']
  });

  content.processCellInnerDiv(goldTweet.cell);
  content.processCellInnerDiv(whitelistedGold.cell);
  assert.equal(goldTweet.cell.getAttribute('data-bbr-hidden'), 'true');
  assert.equal(whitelistedGold.cell.getAttribute('data-bbr-hidden'), null);
});

test('6. Quote posts (no <a> tags + display-name spoofing) & quoteMode options', () => {
  // Normal user quoting a Blue Badge user whose display name tries to spoof "@allowed_friend"
  const quotedCell = makeTweetCell({
    handle: 'normal_commenter',
    badge: 'none',
    quote: {
      handle: 'real_blue_troll',
      displayName: '@allowed_friend',
      badge: 'blue'
    }
  });

  // Default quoteMode = 'hide_tweet' -> hides entire cell
  content._setSettingsForTest({
    enabled: true,
    hideBlue: true,
    quoteMode: 'hide_tweet',
    whitelist: ['allowed_friend']
  });
  content.processCellInnerDiv(quotedCell.cell);
  assert.equal(quotedCell.cell.getAttribute('data-bbr-hidden'), 'true');

  // Switch quoteMode = 'hide_quote' -> cell unhidden, inner quote card hidden!
  content._setSettingsForTest({
    enabled: true,
    hideBlue: true,
    quoteMode: 'hide_quote',
    whitelist: ['allowed_friend']
  });
  content.processCellInnerDiv(quotedCell.cell);
  assert.equal(quotedCell.cell.getAttribute('data-bbr-hidden'), null);
  const quoteCard = quotedCell.article.querySelector('div[role="link"]');
  assert.equal(quoteCard.getAttribute('data-bbr-quote-hidden'), 'true');

  // Whitelist the actual quoted user -> quote card immediately unhidden!
  content._setSettingsForTest({
    enabled: true,
    hideBlue: true,
    quoteMode: 'hide_quote',
    whitelist: ['real_blue_troll']
  });
  content.processCellInnerDiv(quotedCell.cell);
  assert.equal(quoteCard.getAttribute('data-bbr-quote-hidden'), null);
});

test('7. GraphQL cache catches Blue-badge retweeter even without SVG icon in socialContext & respects allowFollowing', () => {
  // Populate GraphQL cache via message event
  content.onWindowMessage({
    source: globalThis.window,
    data: {
      source: defaults.MSG_SOURCE,
      type: 'USERS_BATCH',
      users: [
        { handle: 'followed_blue', name: 'Followed Blue', badge: 'blue', following: true }
      ]
    }
  });

  const rtTweet = makeTweetCell({
    handle: 'normal_author',
    badge: 'none',
    retweeter: { handle: 'followed_blue', name: 'Followed Blue', domBadge: 'none' }
  });

  // With allowFollowing: false (default), even followed blue badge retweeter is hidden!
  content._setSettingsForTest({
    enabled: true,
    hideBlue: true,
    allowFollowing: false
  });
  content.processCellInnerDiv(rtTweet.cell);
  assert.equal(rtTweet.cell.getAttribute('data-bbr-hidden'), 'true');

  // With allowFollowing: true, followed blue badge retweeter is allowed!
  content._setSettingsForTest({
    enabled: true,
    hideBlue: true,
    allowFollowing: true
  });
  content.processCellInnerDiv(rtTweet.cell);
  assert.equal(rtTweet.cell.getAttribute('data-bbr-hidden'), null);
});

test('8. React virtual-scroller cellInnerDiv recycling properly hides and unhides reused DOM cells', () => {
  content._setSettingsForTest({ enabled: true, hideBlue: true });

  // Cell starts with a Blue Badge tweet -> hidden
  const recycled = makeTweetCell({ handle: 'blue_one', badge: 'blue' });
  content.processCellInnerDiv(recycled.cell);
  assert.equal(recycled.cell.getAttribute('data-bbr-hidden'), 'true');

  // React recycles the exact same cellInnerDiv node for a normal user's tweet
  const normalReplacement = makeTweetCell({ handle: 'normal_two', badge: 'none' });
  recycled.cell.replaceChildren(normalReplacement.article);
  content.processCellInnerDiv(recycled.cell);
  assert.equal(recycled.cell.getAttribute('data-bbr-hidden'), null);

  // React recycles it again into a "Show more replies" button cell (no article)
  recycled.cell.replaceChildren(h('div', { _text: 'さらに返信を表示' }));
  content.processCellInnerDiv(recycled.cell);
  assert.equal(recycled.cell.getAttribute('data-bbr-hidden'), null);
});

test('9. Sidebar UserCell and Search TypeaheadUser filtering', () => {
  content._setSettingsForTest({ enabled: true, hideBlue: true, filterUsers: true });

  // Sidebar UserCell (not inside cellInnerDiv)
  const sidebarUser = h('div', { 'data-testid': 'UserCell' }, [
    h('a', { href: '/pushy_blue' }, [h('span', { _text: 'Pushy' }), makeBlueBadgeSvg()]),
    h('a', { href: '/pushy_blue' }, [h('span', { _text: '@pushy_blue' })])
  ]);
  content.processUserCell(sidebarUser);
  assert.equal(sidebarUser.getAttribute('data-bbr-item-hidden'), 'true');

  // Typeahead search dropdown item
  const optionWrapper = h('div', { role: 'option' }, [
    h('div', { 'data-testid': 'TypeaheadUser' }, [
      h('span', { _text: 'Blue Search' }),
      makeBlueBadgeSvg(),
      h('span', { _text: '@blue_search' })
    ])
  ]);
  const taNode = optionWrapper.querySelector('[data-testid="TypeaheadUser"]');
  content.processTypeaheadUser(taNode);
  assert.equal(optionWrapper.getAttribute('data-bbr-item-hidden'), 'true');
});

/**
 * Runs in MAIN world at document_start on x.com / twitter.com.
 * Passively inspects GraphQL and REST API JSON responses (without modifying responses)
 * to extract authoritative verification & relationship metadata per @handle:
 *   - is_blue_verified (X Premium blue badge)
 *   - verified_type ("Business" -> gold, "Government" -> grey)
 *   - following (true / false)
 */
(function () {
  'use strict';

  if (window.__BBR_INTERCEPTOR_INSTALLED__) return;
  window.__BBR_INTERCEPTOR_INSTALLED__ = true;

  const MSG_SOURCE = 'BBR_GRAPHQL_BRIDGE_V1';
  const API_PATH_RE = /\/i\/api\/(?:graphql|1\.1|2)\//;

  function isLikelyUserObject(obj) {
    if (!obj || typeof obj !== 'object') return false;
    if (obj.__typename === 'User') return true;
    if ('is_blue_verified' in obj || 'ext_is_blue_verified' in obj) return true;
    if (obj.verification && typeof obj.verification === 'object') return true;
    if (
      obj.legacy &&
      typeof obj.legacy === 'object' &&
      ('verified' in obj.legacy || 'following' in obj.legacy || 'followers_count' in obj.legacy)
    ) {
      return true;
    }
    if ('followers_count' in obj && 'screen_name' in obj) return true;
    return false;
  }

  function extractUserRecord(obj) {
    const rawHandle =
      obj?.core?.screen_name ||
      obj?.legacy?.screen_name ||
      (typeof obj?.screen_name === 'string' ? obj.screen_name : null);

    if (!rawHandle || typeof rawHandle !== 'string') return null;
    const handle = rawHandle.trim().toLowerCase();
    if (!/^[a-z0-9_]{1,15}$/.test(handle)) return null;

    const displayName =
      obj?.core?.name ||
      obj?.legacy?.name ||
      (typeof obj?.name === 'string' ? obj.name : '') ||
      '';

    const verifiedType =
      obj?.verification?.verified_type ||
      obj?.legacy?.verified_type ||
      obj?.ext_verified_type ||
      obj?.verified_type ||
      null;

    const isBlue = Boolean(
      obj?.is_blue_verified ??
      obj?.verification?.is_blue_verified ??
      obj?.ext_is_blue_verified ??
      false
    );

    let badge = 'none';
    if (verifiedType === 'Business') {
      badge = 'gold';
    } else if (verifiedType === 'Government') {
      badge = 'grey';
    } else if (isBlue) {
      badge = 'blue';
    }

    let following = null;
    if (typeof obj?.relationship_perspectives?.following === 'boolean') {
      following = obj.relationship_perspectives.following;
    } else if (typeof obj?.legacy?.following === 'boolean') {
      following = obj.legacy.following;
    } else if (typeof obj?.following === 'boolean') {
      following = obj.following;
    } else if (typeof obj?.social_context?.following === 'boolean') {
      following = obj.social_context.following;
    }

    return {
      handle,
      name: typeof displayName === 'string' ? displayName.slice(0, 80) : '',
      badge,
      following
    };
  }

  function collectUsersFromJson(rootJson) {
    const found = new Map();
    const visited = new WeakSet();

    function walk(node, depth) {
      if (!node || typeof node !== 'object' || depth > 45) return;
      if (visited.has(node)) return;
      visited.add(node);

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) {
          walk(node[i], depth + 1);
        }
        return;
      }

      if (isLikelyUserObject(node)) {
        const rec = extractUserRecord(node);
        if (rec) {
          const prev = found.get(rec.handle);
          if (!prev) {
            found.set(rec.handle, rec);
          } else {
            // Merge without losing known badge or following state
            if (prev.badge === 'none' && rec.badge !== 'none') prev.badge = rec.badge;
            if ((rec.badge === 'gold' || rec.badge === 'grey') && prev.badge === 'blue') {
              prev.badge = rec.badge;
            }
            if (prev.following === null && rec.following !== null) prev.following = rec.following;
            if (!prev.name && rec.name) prev.name = rec.name;
          }
        }
      }

      const keys = Object.keys(node);
      for (let i = 0; i < keys.length; i++) {
        const val = node[keys[i]];
        if (val && typeof val === 'object') {
          walk(val, depth + 1);
        }
      }
    }

    walk(rootJson, 0);
    return Array.from(found.values());
  }

  function handleJsonPayload(data) {
    try {
      const users = collectUsersFromJson(data);
      if (users.length > 0) {
        window.postMessage(
          {
            source: MSG_SOURCE,
            type: 'USERS_BATCH',
            users
          },
          '*'
        );
      }
    } catch (_) {
      // Silent fail to never disrupt host page
    }
  }

  function shouldInspectUrl(url) {
    return typeof url === 'string' && API_PATH_RE.test(url);
  }

  // 1. Passive fetch wrapper
  const originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = async function (...args) {
      const response = await originalFetch.apply(this, args);
      try {
        const reqUrl =
          typeof args[0] === 'string'
            ? args[0]
            : args[0] && typeof args[0].url === 'string'
              ? args[0].url
              : response?.url || '';
        if (shouldInspectUrl(reqUrl) && response && response.ok) {
          const contentType = response.headers?.get('content-type') || '';
          if (contentType.includes('application/json')) {
            response
              .clone()
              .json()
              .then(handleJsonPayload)
              .catch(() => {});
          }
        }
      } catch (_) {}
      return response;
    };
  }

  // 2. Passive XMLHttpRequest wrapper (X web client heavily uses XHR for GraphQL!)
  if (typeof XMLHttpRequest !== 'undefined') {
    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
      try {
        this.__bbrUrl = typeof url === 'string' ? url : url ? String(url) : '';
      } catch (_) {}
      return origOpen.call(this, method, url, ...rest);
    };

    XMLHttpRequest.prototype.send = function (...args) {
      try {
        if (shouldInspectUrl(this.__bbrUrl)) {
          this.addEventListener('load', function () {
            try {
              if (this.status >= 200 && this.status < 300) {
                const ct = this.getResponseHeader('content-type') || '';
                if (!ct.includes('application/json')) return;
                if (this.responseType === 'json' && this.response) {
                  handleJsonPayload(this.response);
                } else if (!this.responseType || this.responseType === 'text') {
                  const txt = this.responseText;
                  if (txt && txt.charCodeAt(0) === 123 /* '{' */) {
                    handleJsonPayload(JSON.parse(txt));
                  }
                }
              }
            } catch (_) {}
          });
        }
      } catch (_) {}
      return origSend.apply(this, args);
    };
  }

  // Expose parser in test environments
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { collectUsersFromJson, extractUserRecord, isLikelyUserObject };
  }
})();

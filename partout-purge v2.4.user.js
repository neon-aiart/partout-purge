// ==UserScript==
// @name           Partout Purge: Pure Clean Copy Link
// @name:en        Partout Purge: Pure Clean Copy Link
// @name:ja        Partout Purge: Pure Clean Copy Link
// @description    Automatically removes tracking parameters (e.g., `?s=20`, `?t=...`, `?si=...`) and optimizes links for major sites like X (Twitter), YouTube, note, Bluesky, and Amazon (extensible via code editing).
// @description:en Automatically removes tracking parameters (e.g., `?s=20`, `?t=...`, `?si=...`) and optimizes links for major sites like X (Twitter), YouTube, note, Bluesky, and Amazon (extensible via code editing).
// @description:ja X（Twitter）、YouTube、note、Bluesky、Amazonなどの主要サイトで、リンクや画像リンクの不要なトラッキングパラメータ（`?s=20`, `?t=...`, `?si=...` など）を自動削除し、最適化するUserScriptです（編集で拡張可能）
// @version        2.4
// @icon           data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🧼</text></svg>
// @author         ねおん
// @namespace      https://bsky.app/profile/neon-ai.art
// @homepage       https://github.com/neon-aiart
// @match          *://*/*
// @grant          none
// @license        PolyForm Noncommercial 1.0.0; https://polyformproject.org/licenses/noncommercial/1.0.0/
// ==/UserScript==

/**
 * ==============================================================================
 * IMPORTANT NOTICE / 重要事項
 * ==============================================================================
 * Copyright (c) 2026 ねおん (Neon)
 * Licensed under the PolyForm Noncommercial License 1.0.0.
 *   [JP] 本スクリプトは個人利用・非営利目的でのみ使用・改変が許可されます。
 * 無断転載、作者名の書き換え、およびクレジットの削除は固く禁じます。
 * 本スクリプトを改変・配布（フォーク）する場合は、必ず元の作者名（ねおん）
 * およびこのクレジット表記を維持してください。
 *   [EN] This script is licensed for personal and non-commercial use only.
 * Unauthorized re-uploading, modification of authorship, or removal of
 * author credits is strictly prohibited. If you fork this project, you MUST
 * retain the original credits and authorship.
 * ==============================================================================
 * 🫧 Icon Libraries & Licenses:
 * - Heroicons (MIT): https://heroicons.com
 *   - ©️ 2026 Tailwind Labs, Inc.: https://github.com/tailwindlabs/heroicons/blob/master/LICENSE
 * ==============================================================================
 */

(function() {
    'use strict';

    const SCRIPT_VERSION = '2.4';
    const DEBUG = false;
    if (DEBUG) console.log(`[${getFormattedDateTime()}] 🧼 Partout Purge: Pure Clean Copy Link v${SCRIPT_VERSION}: デバッグモード`);

    // 全サイト共通の削除対象パラメータ
    const TRACKING_PARAMS = [ 't', 'si', 'gclid', 'fbclid',
        /^ref_/, /^utm_/, // ← 「ref_」「utm_」で始まるパラメータに全部マッチ
    ];

    // サイトごとのクリーンアップルール
    const SITE_RULES = [ {
        // X (Twitter)
        domains: [ 'x.com', 'twitter.com', 'pbs.twimg.com', ],
        // 削除したいパラメータ
        removeParams: [
            'name', 's', 'a',
            'src',              // hashtag_click などの計測用パラメータ
            /^[0-9A-Za-z]{2}$/, // ランダムな2文字キー（EC=..., 5F=... など）の共有コード
        ],
        // 置換したいパラメータのリスト ({ key, from, to })
        replaceParams: [
            { key: 'name', from: /^(?:large|\d+x\d+)$/, to: 'orig', }, // 「large」または「数字x数字」を orig に書き換え
        ],
        // 削除から除外・保持したいパラメータのリスト（ホワイトリスト）
        whiteParams: [
            'format',
            { key: 'name', value: 'orig', }, // 'name=orig'のときは削除しない
        ],
    }, {
        // YouTube
        domains: [ 'youtube.com', 'youtu.be', ],
        whiteParams: [ 'v', 't', 'list', 'index', ],
    }, {
        // note
        domains: [ 'note.com', ],
        removeParams: [ 'sub_rt', ],
    }, {
        // Bluesky ＆ TOKIMEKI
        domains: [ 'bsky.app', ],
        replacePath: [
            { from: '/feed_thumbnail', to: '/feed_fullsize', },
        ],
    }, {
        // Amazon (主要な国別ドメインの正規表現リスト)
        domains: [ /^(?:www\.)?amazon\.(com|co\.jp|co\.uk|de|fr|it|es|ca|com\.au|in|sg|com\.mx|com\.br|ae|sa|eg)$/, ],
        removeParams: [
            // 基本・最新のトラッキングパラメータ
            'ref', '_encoding', 'th', 'tag', 'content-id', 'dib', 'dib_tag', 'geniuslink', 'keywords', 'qid', 'sr', 'ie', 'ats', 'psc', 'jic',
            // pd_rd_*, pf_rd_*, などの計測・レコメンド系パラメータをまとめて一網打尽にする正規表現
            /^pd_rd_/, /^pf_rd_/, /^[a-z]+_rd_[a-z0-9]+/,
        ],
        replacePath: [
            // 1. パスの途中にある「/ref=...」を削除
            { from: /\/ref=[^/]+/, to: '', },
            // 2. ドメインと /dp/（または/gp/）の間にある長い商品名をきれいに削ぎ落とすルール
            { from: /^\/(?:[^/]+)\/((?:dp|gp)\/[^/]+)/, to: '/$1', },
        ],
    }, {
        // Spotify （ウェブプレイヤー / 公式サイト等）: 正規表現を使って *.spotify.com にマッチ
        domains: [ /^([\w-]+\.)*spotify\.com$/, ], // ドメイン判定を通過
    }, {
        // TVer
        domains: [ 'tver.jp', ],
        removeParams: [ 'utm_medium', ],
    }, {
        // Google AIモード
        domains: [ /^(?:www\.)?google\.(?:com|co\.jp)$/, ],
        removeParams: [
            // 残すパラメータは 'authuser', 'udm', 'mstk', 'csuir',
            // 'atvm', // サイドバーが開いている[1]か閉じている[2]か
            // 'q', // 検索ワード（タブの名前）
            'mtid', // 特定ターンや遷移に紐づく補助 ID
            'oq', // 確定前の検索ワード（打ちかけ）
            'hl', // 言語
            'aep', // AIモードの入り口
            'source', // 検索の起点
            'lns_mode', // Google Lens 系の入力モード指定
            'shem', 'shndl', 'shmd', 'shmds', // 共有（Share）パイプラインの部品, shmd（本体）と shmds（署名）はペア
            'kgs', 'cs', 'sclient', 'gs_lp', 'uact', 'ved', 'iflsig', 'ei', 'sei', 'sxsrf', 'sca_esv', 'elids', 'ictx', 'sa',
        ],
        // 現在のページURLをクリーンコピーするフローティングボタン設定
        copyButton: {
            enable: true,
            position: { top: '20px', right: '20px', }, // top / bottom / right / left で指定
            params: { udm: '50', }, // AIモード（udm=50）のときだけ表示（省略すればドメイン全体で表示）
        },
    }, ];

    function getFormattedDateTime() {
        const now = new Date();

        const pad = (num) => num.toString().padStart(2, '0'); // ２桁にする関数

        const y = now.getFullYear();
        const m = pad(now.getMonth() + 1);
        const d = pad(now.getDate());
        const h = pad(now.getHours());
        const min = pad(now.getMinutes());
        const s = pad(now.getSeconds());

        return `${y}/${m}/${d} ${h}:${min}:${s}`;
    }

    /**
     * ホスト名/URL文字列が指定されたドメイン（文字列または正規表現）にマッチするか判定するヘルパー
     * @param {string} hostname - 例: 'cdn.bsky.app' や 'https://x.com/...'
     * @param {Array<string|RegExp>} domains - SITE_RULES[].domains の配列
     * @returns {boolean}
     */
    function isDomainMatched(hostname, domains) {
        return domains.some((domain) => {
            if (domain instanceof RegExp) return domain.test(hostname);
            if (typeof domain === 'string') return hostname === domain || hostname.endsWith('.' + domain);
            return false;
        });
    }

    /**
     * URL文字列を受け取り、クリーンアップして文字列で返す共通関数
     * @param {string} urlString
     * @returns {string} Cleaned URL
     */
    function cleanUrl(urlString) {
        try {
            const url = new URL(urlString);

            // 現在のドメインにマッチするルールを検索（isDomainMatchedを使用）
            const matchedRule = SITE_RULES.find((rule) => isDomainMatched(url.hostname, rule.domains));

            const replaceParams = matchedRule?.replaceParams || [];
            const replacePath = matchedRule?.replacePath || [];
            const removeParams = matchedRule?.removeParams || [];
            const whiteParams = matchedRule?.whiteParams || [];
            if (DEBUG) console.log(`[DEBUG] Matched Rule:`, { url, replaceParams, replacePath, removeParams, whiteParams, });

            // 1. パスの置換処理 (replacePath)
            replacePath.forEach(({ from, to, }) => {
                if (from instanceof RegExp) {
                    if (from.test(url.pathname)) {
                        url.pathname = url.pathname.replace(from, to);
                        if (DEBUG) console.log(`[DEBUG] Path Replace (RegExp):`, { url, from, to, });
                    }
                } else if (typeof from === 'string' && url.pathname.includes(from)) {
                    url.pathname = url.pathname.replace(from, to);
                    if (DEBUG) console.log(`[DEBUG] Path Replace (String):`, { url, from, to, });
                }
            });

            // 2. パラメータの置換処理 (replaceParams)
            replaceParams.forEach(({ key, from, to, }) => {
                // searchParams を走査して柔軟にマッチング
                for (const [paramKey, paramVal, ] of url.searchParams.entries()) {
                    const isKeyMatch = key instanceof RegExp ? key.test(paramKey) : key === paramKey;
                    if (isKeyMatch) {
                        const isValMatch = from === undefined || (from instanceof RegExp ? from.test(paramVal) : from === paramVal);
                        if (isValMatch) {
                            // 置換後の値を算出（fromが正規表現の場合は置換適用、それ以外は直接to）
                            const newValue = from instanceof RegExp ? paramVal.replace(from, to) : to;
                            url.searchParams.set(paramKey, newValue);
                            if (DEBUG) console.log(`[DEBUG] Replace Param:`, { url, paramKey, paramVal, newValue, });
                        }
                    }
                }
            });

            // 3. 共通削除リストとサイト個別削除リストを統合（重複排除）
            const targetDeleteParams = Array.from(new Set([...TRACKING_PARAMS, ...removeParams,]));

            // 4. 指定したパラメータの削除処理 (whiteParams の条件に一致するものは削除しない)
            for (const param of Array.from(url.searchParams.keys())) {
                const currentValue = url.searchParams.get(param);

                // 削除対象（targetDeleteParams）にヒットするか判定
                const shouldDelete = targetDeleteParams.some((pattern) => {
                    return pattern instanceof RegExp ? pattern.test(param) : pattern === param;
                });

                if (shouldDelete) {
                    // ホワイトリストに含まれるか判定
                    const isWhitelisted = whiteParams.some((white) => {
                        if (typeof white === 'string') return white === param;
                        if (white instanceof RegExp) return white.test(param);
                        if (typeof white === 'object' && white !== null) {
                            const isKeyMatch = white.key instanceof RegExp ? white.key.test(param) : white.key === param;
                            if (isKeyMatch) {
                                return white.value === undefined || (white.value instanceof RegExp ? white.value.test(currentValue) : white.value === currentValue);
                            }
                        }
                        return false;
                    });

                    // ホワイトリストに含まれない場合はパラメータを削除
                    if (!isWhitelisted) {
                        if (DEBUG) console.log(`[DEBUG] Delete Param:`, { url, param, });
                        url.searchParams.delete(param);
                    }
                }
            }

            return url.toString();
        } catch (err) {
            return urlString;
        }
    }

    // 渡されたテキスト（またはURL文字列）がサイトルールに一致するか判定し、必要ならクリーンアップする汎用ハンドラー
    function processText(text) {
        if (!text || typeof text !== 'string') return text;
        const trimmed = text.trim();

        let hostname = trimmed;
        try {
            hostname = new URL(trimmed).hostname;
        } catch (err) {
            // URL形式ではない普通のテキスト選択などの場合
        }

        // SITE_RULES に定義されているドメインのいずれかが含まれているか判定
        const isTarget = SITE_RULES.some((rule) => isDomainMatched(hostname, rule.domains));
        if (isTarget) return cleanUrl(trimmed);
        return text;
    }

    // 1. シェアボタンやテキスト選択コピー時のイベント（copy）
    document.addEventListener('copy', (e) => {
        const selectionText = window.getSelection().toString();
        if (DEBUG) console.groupCollapsed(`[DEBUG] [${getFormattedDateTime()}] 🧼 PPP: copy`, selectionText);
        if (selectionText) {
            const cleaned = processText(selectionText);
            if (selectionText !== cleaned) {
                e.clipboardData.setData('text/plain', cleaned);
                e.preventDefault();
                if (DEBUG) console.log(`Cleaned (Selection Copy)`, cleaned);
            }
        }
        if (DEBUG) console.groupEnd();
    });

    // 2. 右クリックメニューを開いた時のイベント（contextmenu）
    document.addEventListener('contextmenu', (e) => {
        const targets = [];

        // A. 上流にある親のリンク (Aタグ) を探す（テキストリンクや画像リンクのURL用）
        const aTarget = e.target.closest('a');
        if (aTarget && aTarget.href) targets.push({ element: aTarget, prop: 'href', url: aTarget.href, });

        // B. 直接クリックされた画像 (IMGタグ) または親に近いIMGを探す（画像アドレスコピー用）
        const imgTarget = e.target.closest('img');
        if (imgTarget && imgTarget.src) targets.push({ element: imgTarget, prop: 'src', url: imgTarget.src, });

        if (targets.length === 0) return;

        if (DEBUG) {
            console.groupCollapsed(`[DEBUG] [${getFormattedDateTime()}] 🧼 PPP: contextmenu`);
            if (aTarget) console.log(`a Target:`, aTarget.href);
            if (imgTarget) console.log(`img Target:`, imgTarget.src);
            console.log(`Targets:`, targets);
        }

        // ヒットしたターゲット（最大２つ）をそれぞれ processText に通してクリーンアップ
        targets.forEach(({ element, prop, url, }) => {
            const cleaned = processText(url);

            if (url !== cleaned) {
                // 右クリックされた瞬間に一時的に綺麗にしたURLへ差し替え
                element[prop] = cleaned;
                if (DEBUG) console.log(`Cleaned (${element.tagName} / ${prop})`, cleaned);

                // メニュー構築完了直後（0ms後のマクロタスク）で即座に復元
                setTimeout(() => {
                    element[prop] = url;
                    if (DEBUG) console.log(`Restored Original (${element.tagName} / ${prop})`, url);
                }, 0);
            }
        });
        if (DEBUG) console.groupEnd();
    });

    // 3. モダンな Clipboard API (writeText および write) のフック
    if (navigator.clipboard) {
        // A. writeText のフック
        if (navigator.clipboard.writeText) {
            const originalWriteText = navigator.clipboard.writeText;
            navigator.clipboard.writeText = async function(text) {
                try {
                    if (DEBUG) console.groupCollapsed(`[DEBUG] [${getFormattedDateTime()}] 🧼 PPP: write text`, text);
                    const cleaned = typeof text === 'string' ? processText(text) : text;
                    if (text !== cleaned) {
                        if (DEBUG) console.log(`Clipboard.writeText Intercepted`, { before: text, after: cleaned, });
                        return originalWriteText.call(navigator.clipboard, cleaned);
                    }
                } catch (e) {
                    if (DEBUG) console.log(`writeText error`, e);
                } finally {
                    if (DEBUG) console.groupEnd();
                }
                return originalWriteText.call(navigator.clipboard, text);
            };
        }

        // B. write (ClipboardItem) のフック
        if (navigator.clipboard.write) {
            const originalWrite = navigator.clipboard.write;
            navigator.clipboard.write = async function(data) {
                try {
                    if (DEBUG) console.groupCollapsed(`[DEBUG] [${getFormattedDateTime()}] 🧼 PPP: clipboard.write (ClipboardItem)`);

                    const items = Array.isArray(data) ? data : [data, ];
                    let modified = false;
                    const newItems = [];

                    for (const item of items) {
                        if (item && item.types) {
                            let itemModified = false;
                            const typeDataMap = {};

                            for (const type of item.types) {
                                if (type.includes('text')) {
                                    const blob = await item.getType(type);
                                    const text = await blob.text();

                                    const cleaned = processText(text);
                                    if (DEBUG) console.log(`Text Check`, { before: text, after: cleaned, });

                                    if (text !== cleaned) {
                                        typeDataMap[type] = new Blob([cleaned, ], { type: type, });
                                        itemModified = true;
                                        modified = true;
                                    } else {
                                        typeDataMap[type] = blob;
                                    }
                                }
                            }

                            if (itemModified) {
                                newItems.push(new ClipboardItem(typeDataMap));
                            } else {
                                newItems.push(item);
                            }
                        } else {
                            newItems.push(item);
                        }
                    }

                    if (modified) {
                        if (DEBUG) console.log(`Returning modified ClipboardItem`);
                        return originalWrite.call(navigator.clipboard, Array.isArray(data) ? newItems : newItems[0]);
                    }
                } catch (e) {
                    if (DEBUG) console.log(`write error`, e);
                } finally {
                    if (DEBUG) console.groupEnd();
                }
                return originalWrite.call(navigator.clipboard, data);
            };
        }
    }

    // 4. 現在のページURLをクリーンコピーするフローティングボタンの初期化
    function initCopyButton() {
        const matchedRule = SITE_RULES.find((rule) => isDomainMatched(location.hostname, rule.domains));
        const btnConfig = matchedRule?.copyButton;
        if (!btnConfig?.enable) return;

        // Trusted Types (CSP) 環境でも安全に動作するよう createElementNS でSVGを生成
        function createSvgIcon(pathD) {
            const svgNS = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(svgNS, 'svg');
            svg.setAttribute('fill', 'none');
            svg.setAttribute('viewBox', '0 0 24 24');
            svg.setAttribute('stroke-width', '2'); // 小さくなったので少しだけ線をくっきり（1.5 -> 2）
            svg.setAttribute('stroke', 'currentColor');
            svg.style.width = '12px';
            svg.style.height = '12px';
            svg.style.display = 'block';

            const path = document.createElementNS(svgNS, 'path');
            path.setAttribute('stroke-linecap', 'round');
            path.setAttribute('stroke-linejoin', 'round');
            path.setAttribute('d', pathD);

            svg.appendChild(path);
            return svg;
        }

        const SHARE_PATH = 'M7.217 10.907a2.25 2.25 0 1 0 0 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186 9.566-5.314m-9.566 7.5 9.566 5.314m0 0a2.25 2.25 0 1 0 3.935 2.186 2.25 2.25 0 0 0-3.935-2.186Zm0-12.814a2.25 2.25 0 1 0 3.933-2.185 2.25 2.25 0 0 0-3.933 2.185Z';
        const CHECK_PATH = 'm4.5 12.75 6 6 9-13.5';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.title = 'クリーンURLをコピー (Partout Purge)';
        btn.setAttribute('aria-label', 'クリーンURLをコピー');

        // スタイル設定（Blueskyカラーの水色背景）
        Object.assign(btn.style, {
            position: 'fixed',
            zIndex: '2147483647',
            width: '20px',
            height: '20px',
            borderRadius: '50%',
            border: 'none',
            backgroundColor: '#1185fe',
            color: '#ffffff',
            boxShadow: '0 1px 4px rgba(0, 0, 0, 0.25)',
            cursor: 'pointer',
            display: 'none',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0',
            opacity: '0.45',
            transition: 'opacity 0.2s, transform 0.15s, background-color 0.2s',
        });

        // position（top / bottom / right / left）の適用と画面内への補正（0 〜 ウィンドウ幅/高さ - 20px）
        const BUTTON_SIZE = 20;
        const pos = btnConfig.position || { top: '20px', right: '20px', };

        function clampPx(value, max) {
            const num = parseFloat(value);
            if (Number.isNaN(num)) return value; // 'auto' や '%' など数値以外が指定された場合はそのまま
            const clamped = Math.min(Math.max(0, num), Math.max(0, max));
            return `${clamped}px`;
        }

        function applyButtonPosition() {
            const maxX = window.innerWidth - BUTTON_SIZE;
            const maxY = window.innerHeight - BUTTON_SIZE;

            if (pos.top !== undefined) btn.style.top = clampPx(pos.top, maxY);
            if (pos.bottom !== undefined) btn.style.bottom = clampPx(pos.bottom, maxY);
            if (pos.right !== undefined) btn.style.right = clampPx(pos.right, maxX);
            if (pos.left !== undefined) btn.style.left = clampPx(pos.left, maxX);
        }

        applyButtonPosition();
        window.addEventListener('resize', applyButtonPosition);

        btn.appendChild(createSvgIcon(SHARE_PATH));

        btn.addEventListener('mouseenter', () => {
            btn.style.opacity = '1';
            btn.style.transform = 'scale(1.15)';
        });
        btn.addEventListener('mouseleave', () => {
            btn.style.opacity = '0.45';
            btn.style.transform = 'scale(1)';
        });

        let resetTimer = null;
        btn.addEventListener('click', async () => {
            const cleaned = cleanUrl(location.href);
            try {
                await navigator.clipboard.writeText(cleaned);
                if (DEBUG) console.log(`[${getFormattedDateTime()}] 🧼 PPP: Floating Button Copied`, cleaned);

                btn.replaceChildren(createSvgIcon(CHECK_PATH));
                btn.style.backgroundColor = '#0a70dc';

                if (resetTimer) clearTimeout(resetTimer);
                resetTimer = setTimeout(() => {
                    btn.replaceChildren(createSvgIcon(SHARE_PATH));
                    btn.style.backgroundColor = '#1185fe';
                }, 900);
            } catch (err) {
                if (DEBUG) console.error(`[${getFormattedDateTime()}] 🧼 PPP: Floating Button Copy Failed`, err);
            }
        });

        // URLパラメータ条件（params）のチェック＆表示切り替え
        function updateButtonVisibility() {
            if (!document.body) return;
            if (!btn.isConnected) document.body.appendChild(btn);

            if (!btnConfig.params) {
                btn.style.display = 'flex';
                return;
            }

            const searchParams = new URLSearchParams(location.search);
            const isMatched = Object.entries(btnConfig.params).every(([key, val, ]) => {
                if (!searchParams.has(key)) return false;
                if (val === undefined) return true;
                const currentVal = searchParams.get(key);
                return val instanceof RegExp ? val.test(currentVal) : currentVal === String(val);
            });

            btn.style.display = isMatched ? 'flex' : 'none';
        }

        // SPA遷移（history.pushState / replaceState / popstate）を監視して表示を自動更新
        const wrapHistoryMethod = (method) => {
            const original = history[method];
            history[method] = function(...args) {
                const result = original.apply(this, args);
                updateButtonVisibility();
                return result;
            };
        };
        wrapHistoryMethod('pushState');
        wrapHistoryMethod('replaceState');
        window.addEventListener('popstate', updateButtonVisibility);

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', updateButtonVisibility);
        } else {
            updateButtonVisibility();
        }
    }

    initCopyButton();
})();

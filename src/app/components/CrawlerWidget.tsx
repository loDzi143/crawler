import './crawler-widget.css';
import { useState, useCallback, useEffect, useRef } from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import useEmblaCarousel from 'embla-carousel-react';
import { useTheme } from 'next-themes';
import {
  Globe, Clock, X, ZoomIn, ChevronLeft, ChevronRight,
  FileCode2, Hash, ExternalLink, AlertCircle, Tag, Info,
  Image as ImageIcon, Archive, Download, ArrowLeft,
} from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { NetworkGraph, type GNode, type GLink } from './NetworkGraph';

// ─── Types ────────────────────────────────────────────────────────────────────

type RiskLevel  = 'critical' | 'high' | 'medium' | 'low';
type NodeType   = 'domain' | 'ip';

interface TagDef        { id: number; label: string; cls: string }
interface ScreenshotDef { id: number; url: string;   date: string }
interface ScriptDef     { id: number; url: string;   type: string; status: string; hash: string }
interface WarcDef       { filename: string; date: string; size: string; entries: number }

interface ResourceInfo {
  domain:       string;
  lastCheck:    string;
  category:     string;
  description:  string;
  ip:           string;
  asn:          string;
  country:      string;
  tags:         TagDef[];
  screenshots:  ScreenshotDef[];
    scripts:      ScriptDef[];
    warcs:        WarcDef[];
    graph:        { nodes: GNode[]; links: GLink[] };
}

// ─── Tag style presets ────────────────────────────────────────────────────────

const T = {
  red:    'bg-rose-50   text-rose-600   border-rose-200   dark:bg-rose-500/10   dark:text-rose-400   dark:border-rose-500/25',
  amber:  'bg-amber-50  text-amber-600  border-amber-200  dark:bg-amber-500/10  dark:text-amber-400  dark:border-amber-500/25',
  blue:   'bg-blue-50   text-blue-600   border-blue-200   dark:bg-blue-500/10   dark:text-blue-400   dark:border-blue-500/25',
  orange: 'bg-orange-50 text-orange-600 border-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/25',
  violet: 'bg-violet-50 text-violet-600 border-violet-200 dark:bg-violet-500/10 dark:text-violet-400 dark:border-violet-500/25',
  green:  'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/25',
  slate:  'bg-slate-50  text-slate-600  border-slate-200  dark:bg-slate-500/10  dark:text-slate-400  dark:border-slate-500/25',
};

// ─── Screenshot assets ────────────────────────────────────────────────────────

const SHOTS = [
  { id: 1, url: 'https://images.unsplash.com/photo-1762330474207-ae7280bdef66?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxwaGlzaGluZyUyMHdlYnNpdGUlMjBzY3JlZW5zaG90JTIwYnJvd3NlcnxlbnwxfHx8fDE3Nzc5OTE2NzZ8MA&ixlib=rb-4.1.0&q=80&w=1080', date: '05.05.2026' },
  { id: 2, url: 'https://images.unsplash.com/photo-1762330474120-71b4057a8b40?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxsb2dpbiUyMGZvcm0lMjBzdXNwaWNpb3VzJTIwd2Vic2l0ZXxlbnwxfHx8fDE3Nzc5OTE2Nzl8MA&ixlib=rb-4.1.0&q=80&w=1080', date: '03.05.2026' },
  { id: 3, url: 'https://images.unsplash.com/photo-1642052502352-d280c0756b9d?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxjcnlwdG9jdXJyZW5jeSUyMHNjYW0lMjB3ZWJzaXRlfGVufDF8fHx8MTc3Nzk5MTY3OXww&ixlib=rb-4.1.0&q=80&w=1080', date: '01.05.2026' },
  { id: 4, url: 'https://images.unsplash.com/photo-1651129518942-21b21bd497e9?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxmYWtlJTIwYmFuayUyMHdlYnNpdGUlMjBpbnRlcmZhY2V8ZW58MXx8fHwxNzc3OTkxNjc5fDA&ixlib=rb-4.1.0&q=80&w=1080', date: '28.04.2026' },
  { id: 5, url: 'https://images.unsplash.com/photo-1719253481072-5579e62d0a3f?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxkYXJrJTIwd2ViJTIwbWFsd2FyZSUyMGN5YmVyc2VjdXJpdHl8ZW58MXx8fHwxNzc3OTkxNjc2fDA&ixlib=rb-4.1.0&q=80&w=1080', date: '25.04.2026' },
];

// ─── Resource database ────────────────────────────────────────────────────────

const RESOURCE_DB: Record<string, ResourceInfo> = {

  // ── 1. Root resource ──────────────────────────────────────────────────────
  'example-phishing.com': {
    domain: 'example-phishing.com', lastCheck: '05.05.2026',
    category: 'Фишинговый сайт', description:
      'Веб-сайт имитирует интерфейс популярной криптовалютной биржи с целью кражи учётных данных пользователей. На главной странице размещена форма авторизации, стилистически идентичная оригинальному ресурсу. Обнаружены признаки сбора данных платёжных карт и автоматической переадресации трафика на подконтрольные домены.',
    ip: '185.220.101.47', asn: 'AS60068 (CDN77)', country: 'NL · Нидерланды',
    tags: [
      { id: 1, label: 'phishing',   cls: T.red    },
      { id: 2, label: 'crypto',     cls: T.amber  },
      { id: 3, label: 'login-form', cls: T.blue   },
      { id: 4, label: 'suspicious', cls: T.orange },
    ],
    screenshots: SHOTS,
    scripts: [
      { id: 1, url: 'https://cdn-phish-assets.net/js/collector.min.js',           type: 'Collector',    status: 'malicious',  hash: 'a3f9b2c1d4e5f678' },
      { id: 2, url: 'https://example-phishing.com/assets/main.bundle.js',         type: 'Core',         status: 'suspicious', hash: 'b1c2d3e4f5a6b7c8' },
      { id: 3, url: 'https://analytics-track-99.io/gtm.js',                       type: 'Tracker',      status: 'suspicious', hash: 'c2d3e4f5a6b7c8d9' },
      { id: 4, url: 'https://ajax.googleapis.com/ajax/libs/jquery/3.6.0/jquery.min.js', type: 'Library', status: 'clean',     hash: 'd3e4f5a6b7c8d9e0' },
      { id: 5, url: 'https://example-phishing.com/crypto/wallet-connect.js',      type: 'Payload',      status: 'malicious',  hash: 'e4f5a6b7c8d9e0f1' },
      { id: 6, url: 'https://user-data-collect.xyz/beacon.js',                    type: 'Exfiltration', status: 'malicious',  hash: 'f5a6b7c8d9e0f1a2' },
    ],
    warcs: [
      { filename: 'example-phishing.com_2026-05-05.warc', date: '05.05.2026, 14:23 UTC', size: '47.3 MB', entries: 2148 },
      { filename: 'example-phishing.com_2026-05-03.warc', date: '03.05.2026, 09:15 UTC', size: '38.1 MB', entries: 1872 },
    ],
    graph: {
      nodes: [
        { id: 'example-phishing.com',    label: 'example-phishing.com',    type: 'domain', depth: 0 },
        { id: 'cdn-phish-assets.net',    label: 'cdn-phish-assets.net',    type: 'domain', depth: 1, risk: 'critical' },
        { id: 'secure-login-verify.com', label: 'secure-login-verify.com', type: 'domain', depth: 1, risk: 'high'     },
        { id: 'analytics-track-99.io',   label: 'analytics-track-99.io',   type: 'domain', depth: 1, risk: 'medium'   },
        { id: 'payment-gate-secure.cc',  label: 'payment-gate-secure.cc',  type: 'domain', depth: 1, risk: 'critical' },
        { id: 'user-data-collect.xyz',   label: 'user-data-collect.xyz',   type: 'domain', depth: 1, risk: 'critical' },
        { id: '185.220.101.47',          label: '185.220.101.47',          type: 'ip',     depth: 1 },
        { id: '104.21.33.77',            label: '104.21.33.77',            type: 'ip',     depth: 2 },
        { id: 'malware-drop.ru',         label: 'malware-drop.ru',         type: 'domain', depth: 2, risk: 'critical' },
        { id: '195.54.161.22',           label: '195.54.161.22',           type: 'ip',     depth: 2 },
        { id: 'track-server-eu.io',      label: 'track-server-eu.io',      type: 'domain', depth: 2, risk: 'medium'   },
        { id: '91.108.4.12',             label: '91.108.4.12',             type: 'ip',     depth: 3 },
        { id: 'data-harvest.net',        label: 'data-harvest.net',        type: 'domain', depth: 3, risk: 'high'     },
      ],
      links: [
        { source: 'example-phishing.com',    target: 'cdn-phish-assets.net'    },
        { source: 'example-phishing.com',    target: 'secure-login-verify.com' },
        { source: 'example-phishing.com',    target: 'analytics-track-99.io'   },
        { source: 'example-phishing.com',    target: 'payment-gate-secure.cc'  },
        { source: 'example-phishing.com',    target: 'user-data-collect.xyz'   },
        { source: 'example-phishing.com',    target: '185.220.101.47'          },
        { source: 'cdn-phish-assets.net',    target: '104.21.33.77'            },
        { source: 'cdn-phish-assets.net',    target: 'malware-drop.ru'         },
        { source: 'secure-login-verify.com', target: '195.54.161.22'           },
        { source: 'analytics-track-99.io',   target: 'track-server-eu.io'      },
        { source: 'malware-drop.ru',         target: '91.108.4.12'             },
        { source: 'track-server-eu.io',      target: 'data-harvest.net'        },
      ],
    },
  },

  // ── 2. CDN node ───────────────────────────────────────────────────────────
  'cdn-phish-assets.net': {
    domain: 'cdn-phish-assets.net', lastCheck: '05.05.2026',
    category: 'Вредоносный CDN', description:
      'Сервер используется для хранения и доставки вредоносных JavaScript-пейлоадов. Зафиксирована связь с несколькими фишинговыми кампаниями. Домен зарегистрирован через анонимного регистратора; WHOIS скрыт.',
    ip: '104.21.33.77', asn: 'AS13335 (Cloudflare)', country: 'US · США',
    tags: [
      { id: 1, label: 'malware-cdn',     cls: T.red    },
      { id: 2, label: 'script-delivery', cls: T.orange },
      { id: 3, label: 'critical',        cls: T.violet },
    ],
    screenshots: [SHOTS[0], SHOTS[2], SHOTS[4]],
    scripts: [
      { id: 1, url: 'https://cdn-phish-assets.net/js/collector.min.js',    type: 'Collector', status: 'malicious',  hash: 'a3f9b2c1d4e5f678' },
      { id: 2, url: 'https://cdn-phish-assets.net/js/keylogger.min.js',    type: 'Keylogger', status: 'malicious',  hash: 'cc1d2e3f4a5b6c7d' },
      { id: 3, url: 'https://cdn-phish-assets.net/js/form-grabber.js',     type: 'Grabber',   status: 'malicious',  hash: 'dd2e3f4a5b6c7d8e' },
    ],
    warcs: [
      { filename: 'cdn-phish-assets.net_2026-05-05.warc', date: '05.05.2026, 15:01 UTC', size: '12.8 MB', entries: 634 },
      { filename: 'cdn-phish-assets.net_2026-05-01.warc', date: '01.05.2026, 11:40 UTC', size: '9.4 MB', entries: 512 },
    ],
    graph: {
      nodes: [
        { id: 'cdn-phish-assets.net',    label: 'cdn-phish-assets.net',    type: 'domain', depth: 0 },
        { id: 'example-phishing.com',    label: 'example-phishing.com',    type: 'domain', depth: 1, risk: 'high'     },
        { id: 'secure-login-verify.com', label: 'secure-login-verify.com', type: 'domain', depth: 1, risk: 'high'     },
        { id: '104.21.33.77',            label: '104.21.33.77',            type: 'ip',     depth: 1 },
        { id: 'malware-drop.ru',         label: 'malware-drop.ru',         type: 'domain', depth: 1, risk: 'critical' },
        { id: '91.108.4.12',             label: '91.108.4.12',             type: 'ip',     depth: 2 },
        { id: 'payload-server.cc',       label: 'payload-server.cc',       type: 'domain', depth: 2, risk: 'critical' },
      ],
      links: [
        { source: 'cdn-phish-assets.net',    target: 'example-phishing.com'    },
        { source: 'cdn-phish-assets.net',    target: 'secure-login-verify.com' },
        { source: 'cdn-phish-assets.net',    target: '104.21.33.77'            },
        { source: 'cdn-phish-assets.net',    target: 'malware-drop.ru'         },
        { source: 'malware-drop.ru',         target: '91.108.4.12'             },
        { source: 'malware-drop.ru',         target: 'payload-server.cc'       },
      ],
    },
  },

  // ── 3. Login harvester ────────────────────────────────────────────────────
  'secure-login-verify.com': {
    domain: 'secure-login-verify.com', lastCheck: '04.05.2026',
    category: 'Перехватчик учётных данных', description:
      'Домен используется для перехвата учётных данных пользователей через поддельную страницу авторизации. Все введённые логины и пароли передаются на сервер злоумышленника в зашифрованном виде.',
    ip: '195.54.161.22', asn: 'AS51167 (Contabo)', country: 'DE · Германия',
    tags: [
      { id: 1, label: 'credential-theft', cls: T.red    },
      { id: 2, label: 'redirect',         cls: T.amber  },
      { id: 3, label: 'phishing',         cls: T.orange },
    ],
    screenshots: [SHOTS[1], SHOTS[3]],
    scripts: [
      { id: 1, url: 'https://secure-login-verify.com/js/auth.js',  type: 'Auth-Spoof',  status: 'malicious',  hash: 'ee3f4a5b6c7d8e9f' },
      { id: 2, url: 'https://secure-login-verify.com/js/post.js',  type: 'Exfiltration',status: 'malicious',  hash: 'ff4a5b6c7d8e9f00' },
    ],
    warcs: [
      { filename: 'secure-login-verify.com_2026-05-04.warc', date: '04.05.2026, 09:11 UTC', size: '8.1 MB', entries: 312 },
    ],
    graph: {
      nodes: [
        { id: 'secure-login-verify.com', label: 'secure-login-verify.com', type: 'domain', depth: 0 },
        { id: 'example-phishing.com',    label: 'example-phishing.com',    type: 'domain', depth: 1, risk: 'high'     },
        { id: '195.54.161.22',           label: '195.54.161.22',           type: 'ip',     depth: 1 },
        { id: 'credential-store.biz',    label: 'credential-store.biz',    type: 'domain', depth: 1, risk: 'critical' },
        { id: '178.32.12.45',            label: '178.32.12.45',            type: 'ip',     depth: 2 },
        { id: 'data-sink.cc',            label: 'data-sink.cc',            type: 'domain', depth: 2, risk: 'high'     },
      ],
      links: [
        { source: 'secure-login-verify.com', target: 'example-phishing.com' },
        { source: 'secure-login-verify.com', target: '195.54.161.22'        },
        { source: 'secure-login-verify.com', target: 'credential-store.biz' },
        { source: 'credential-store.biz',    target: '178.32.12.45'         },
        { source: 'credential-store.biz',    target: 'data-sink.cc'         },
      ],
    },
  },

  // ── 4. Tracker ────────────────────────────────────────────────────────────
  'analytics-track-99.io': {
    domain: 'analytics-track-99.io', lastCheck: '04.05.2026',
    category: 'Трекер / Шпионский сервис', description:
      'Сервис ведёт скрытый сбор поведенческих данных пользователей: нажатия клавиш, движения мыши, введённые формы. Данные передаются агрегатору данных track-server-eu.io, связанному с тёмными рынками.',
    ip: '77.88.21.99', asn: 'AS29182 (iQnet)', country: 'RU · Россия',
    tags: [
      { id: 1, label: 'tracking',        cls: T.amber  },
      { id: 2, label: 'data-collection', cls: T.orange },
      { id: 3, label: 'spyware',         cls: T.red    },
    ],
    screenshots: [SHOTS[2], SHOTS[4]],
    scripts: [
      { id: 1, url: 'https://analytics-track-99.io/gtm.js',     type: 'Tracker', status: 'suspicious', hash: 'c2d3e4f5a6b7c8d9' },
      { id: 2, url: 'https://analytics-track-99.io/capture.js', type: 'Capture', status: 'malicious',  hash: 'aa0b1c2d3e4f5060' },
    ],
    warcs: [
      { filename: 'analytics-track-99.io_2026-05-04.warc', date: '04.05.2026, 11:37 UTC', size: '5.4 MB', entries: 198 },
      { filename: 'analytics-track-99.io_2026-04-28.warc', date: '28.04.2026, 16:22 UTC', size: '4.9 MB', entries: 176 },
    ],
    graph: {
      nodes: [
        { id: 'analytics-track-99.io', label: 'analytics-track-99.io', type: 'domain', depth: 0 },
        { id: 'example-phishing.com',  label: 'example-phishing.com',  type: 'domain', depth: 1, risk: 'high'   },
        { id: 'track-server-eu.io',    label: 'track-server-eu.io',    type: 'domain', depth: 1, risk: 'medium' },
        { id: '77.88.21.99',           label: '77.88.21.99',           type: 'ip',     depth: 1 },
        { id: 'data-harvest.net',      label: 'data-harvest.net',      type: 'domain', depth: 2, risk: 'high'   },
        { id: '92.45.12.88',           label: '92.45.12.88',           type: 'ip',     depth: 2 },
      ],
      links: [
        { source: 'analytics-track-99.io', target: 'example-phishing.com' },
        { source: 'analytics-track-99.io', target: 'track-server-eu.io'   },
        { source: 'analytics-track-99.io', target: '77.88.21.99'          },
        { source: 'track-server-eu.io',    target: 'data-harvest.net'     },
        { source: 'track-server-eu.io',    target: '92.45.12.88'          },
      ],
    },
  },

  // ── 5. Malware dropper ────────────────────────────────────────────────────
  'malware-drop.ru': {
    domain: 'malware-drop.ru', lastCheck: '03.05.2026',
    category: 'Дроппер вредоносного ПО', description:
      'Ресурс служит промежуточным звеном в цепочке заражения. Распространяет шифровальщик-вымогатель через замаскированные ссылки. Обнаружены активные кампании против финансовых учреждений.',
    ip: '91.108.4.12', asn: 'AS62173 (Serverius)', country: 'NL · Нидерланды',
    tags: [
      { id: 1, label: 'malware',  cls: T.red    },
      { id: 2, label: 'dropper',  cls: T.orange },
      { id: 3, label: 'ransomware', cls: T.violet },
    ],
    screenshots: [SHOTS[4], SHOTS[0]],
    scripts: [
      { id: 1, url: 'https://malware-drop.ru/drop.php',         type: 'Dropper',  status: 'malicious', hash: 'bb0c1d2e3f4a5b6c' },
      { id: 2, url: 'https://malware-drop.ru/payload/enc.exe',  type: 'Payload',  status: 'malicious', hash: 'cc1d2e3f4a5b6c7d' },
    ],
    warcs: [
      { filename: 'malware-drop.ru_2026-05-03.warc', date: '03.05.2026, 08:55 UTC', size: '3.7 MB', entries: 89 },
    ],
    graph: {
      nodes: [
        { id: 'malware-drop.ru',      label: 'malware-drop.ru',      type: 'domain', depth: 0 },
        { id: 'cdn-phish-assets.net', label: 'cdn-phish-assets.net', type: 'domain', depth: 1, risk: 'critical' },
        { id: '91.108.4.12',          label: '91.108.4.12',          type: 'ip',     depth: 1 },
        { id: 'payload-server.cc',    label: 'payload-server.cc',    type: 'domain', depth: 1, risk: 'critical' },
        { id: '45.89.23.167',         label: '45.89.23.167',         type: 'ip',     depth: 2 },
        { id: 'exploit-kit.ru',       label: 'exploit-kit.ru',       type: 'domain', depth: 2, risk: 'critical' },
      ],
      links: [
        { source: 'malware-drop.ru',   target: 'cdn-phish-assets.net' },
        { source: 'malware-drop.ru',   target: '91.108.4.12'          },
        { source: 'malware-drop.ru',   target: 'payload-server.cc'    },
        { source: 'payload-server.cc', target: '45.89.23.167'         },
        { source: 'payload-server.cc', target: 'exploit-kit.ru'       },
      ],
    },
  },
};

// ── Fallback for domains not in DB ────────────────────────────────────────────

function buildFallback(domain: string): ResourceInfo {
  return {
    domain, lastCheck: '05.05.2026',
    category: 'Связанный ресурс',
    description: `Ресурс был обнаружен в ходе анализа связанных доменов. Требуется дополнительное исследование для определения роли в инфраструктуре.`,
    ip: '10.0.0.1', asn: 'AS0 (Unknown)', country: 'XX · Неизвестно',
    tags: [{ id: 1, label: 'unknown', cls: T.slate }],
    screenshots: [SHOTS[0]],
    scripts: [{ id: 1, url: `https://${domain}/js/app.js`, type: 'Unknown', status: 'suspicious', hash: 'f0e1d2c3b4a59687' }],
    warcs: [
      { filename: `${domain.replace(/\./g, '-')}_2026-05-05.warc`, date: '05.05.2026, 14:00 UTC', size: '1.2 MB', entries: 47 },
    ],
    graph: {
      nodes: [
        { id: domain,                  label: domain,                  type: 'domain', depth: 0 },
        { id: 'example-phishing.com',  label: 'example-phishing.com',  type: 'domain', depth: 1, risk: 'high' },
        { id: '10.0.0.1',              label: '10.0.0.1',              type: 'ip',     depth: 1 },
      ],
      links: [
        { source: domain, target: 'example-phishing.com' },
        { source: domain, target: '10.0.0.1' },
      ],
    },
  };
}

function getResource(domain: string): ResourceInfo {
  return RESOURCE_DB[domain] ?? buildFallback(domain);
}

const ROOT_DOMAIN = 'example-phishing.com';

// ─── Shared sub-components ────────────────────────────────────────────────────

function RiskBadge({ risk }: { risk: RiskLevel }) {
  const s = {
    critical: T.red, high: T.orange, medium: T.amber, low: T.green,
  };
  const l = { critical: 'Критический', high: 'Высокий', medium: 'Средний', low: 'Низкий' };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs border ${s[risk]}`}>{l[risk]}</span>;
}

function StatusDot({ status }: { status: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${status === 'active' ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-600'}`} />
      <span className="text-sm text-slate-500 dark:text-slate-400">{status === 'active' ? 'Активен' : 'Неактивен'}</span>
    </span>
  );
}

function ScriptStatusBadge({ status }: { status: string }) {
  const s: Record<string, string> = {
    malicious: T.red, suspicious: T.amber, clean: T.green,
  };
  const l: Record<string, string> = { malicious: 'Вредоносный', suspicious: 'Подозрительный', clean: 'Чистый' };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs border ${s[status] ?? T.amber}`}>{l[status] ?? status}</span>;
}

const Divider = () => <div className="h-px bg-slate-100 dark:bg-[#21262d]" />;

// ─── Tab: Main Info ───────────────────────────────────────────────────────────

function MainInfoTab({ res }: { res: ResourceInfo }) {
  return (
    <div className="p-6 space-y-5">
      {/* Tags */}
      <div>
        <div className="flex items-center gap-1.5 mb-3">
          <Tag size={12} className="text-slate-400" />
          <span className="text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500">Теги</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {res.tags.map(t => (
            <span key={t.id} className={`inline-flex items-center px-3 py-1 rounded-full text-xs border ${t.cls}`}>{t.label}</span>
          ))}
        </div>
      </div>
      <Divider />
      {/* Category */}
      <div>
        <div className="flex items-center gap-1.5 mb-3">
          <AlertCircle size={12} className="text-slate-400" />
          <span className="text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500">Категория</span>
        </div>
        <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm border ${T.red}`}>
          <AlertCircle size={13} />{res.category}
        </span>
      </div>
      <Divider />
      {/* Description */}
      <div>
        <div className="flex items-center gap-1.5 mb-3">
          <Info size={12} className="text-slate-400" />
          <span className="text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500">Описание</span>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{res.description}</p>
      </div>
      <Divider />
      {/* Meta */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'IP-адрес', value: res.ip      },
          { label: 'ASN',      value: res.asn     },
          { label: 'Страна',   value: res.country },
        ].map(item => (
          <div key={item.label} className="p-3 rounded-lg bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/[0.05]">
            <div className="text-[10px] text-slate-400 dark:text-slate-500 mb-1">{item.label}</div>
            <div className="text-sm text-slate-700 dark:text-slate-200">{item.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Tab: Screenshots ─────────────────────────────────────────────────────────

function ScreenshotsTab({ res }: { res: ResourceInfo }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false, align: 'start', dragFree: true });
  const [prevEnabled, setPrev] = useState(false);
  const [nextEnabled, setNext] = useState(false);
  const [selected, setSelected] = useState<ScreenshotDef | null>(null);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setPrev(emblaApi.canScrollPrev());
    setNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on('select', onSelect);
    emblaApi.on('reInit', onSelect);
    return () => { emblaApi.off('select', onSelect); emblaApi.off('reInit', onSelect); };
  }, [emblaApi, onSelect]);

  // Reset when resource changes
  useEffect(() => { setSelected(null); }, [res.domain]);

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-1.5">
          <ImageIcon size={12} className="text-slate-400" />
          <span className="text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Скриншоты · {res.screenshots.length}
          </span>
        </div>
        <div className="flex gap-1.5">
          {[
            { disabled: !prevEnabled, onClick: () => emblaApi?.scrollPrev(), icon: <ChevronLeft size={13} /> },
            { disabled: !nextEnabled, onClick: () => emblaApi?.scrollNext(), icon: <ChevronRight size={13} /> },
          ].map((btn, i) => (
            <button key={i} onClick={btn.onClick} disabled={btn.disabled}
              className="w-7 h-7 rounded-lg flex items-center justify-center border border-slate-200 dark:border-white/10 text-slate-500 hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed transition-all">
              {btn.icon}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex gap-3">
          {res.screenshots.map(shot => (
            <div key={shot.id}
              className="flex-none w-[260px] rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] cursor-pointer group hover:border-cyan-500/50 transition-all"
              onClick={() => setSelected(shot)}>
              <div className="relative overflow-hidden aspect-video">
                <ImageWithFallback src={shot.url} alt={shot.date}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center">
                  <ZoomIn size={18} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
              <div className="px-3 py-2 flex items-center justify-between">
                <span className="text-xs text-slate-400 dark:text-slate-500 font-mono">{shot.date}</span>
                <ExternalLink size={10} className="text-slate-300 dark:text-slate-600" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Fullscreen */}
      <DialogPrimitive.Root open={!!selected} onOpenChange={open => !open && setSelected(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 bg-black/85 z-50 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 outline-none">
            <DialogPrimitive.Title className="sr-only">Просмотр скриншота</DialogPrimitive.Title>
            <div className="relative max-w-5xl w-full">
              {selected && (
                <>
                  <ImageWithFallback src={selected.url} alt={selected.date}
                    className="w-full max-h-[80vh] object-contain rounded-xl shadow-2xl" />
                  <div className="mt-3 flex items-center justify-center gap-2">
                    <Clock size={11} className="text-slate-400" />
                    <span className="text-sm text-slate-400 font-mono">{selected.date}</span>
                  </div>
                </>
              )}
              <DialogPrimitive.Close className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white hover:bg-slate-700 transition-all">
                <X size={13} />
              </DialogPrimitive.Close>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}

// ─── Tab: Network Graph ───────────────────────────────────────────────────────

function ResourcesGraphTab({
  res,
  onNavigate,
}: {
  res: ResourceInfo;
  onNavigate: (domain: string) => void;
}) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const handleNodeClick = useCallback((id: string, type: NodeType) => {
    if (type === 'domain') onNavigate(id);
  }, [onNavigate]);

  return (
    <div className="p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Граф связей · {res.graph.nodes.length} узлов · {res.graph.links.length} связей
          </span>
        </div>
        {/* Legend */}
        <div className="flex items-center gap-4 text-[10px] text-slate-400 dark:text-slate-500">
          <span className="flex items-center gap-1.5">
            <svg width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" fill="currentColor" fillOpacity=".5" stroke="currentColor" strokeWidth="1.5" /></svg>
            Домен
          </span>
          <span className="flex items-center gap-1.5">
            <svg width="12" height="12" viewBox="0 0 12 12"><rect x="1" y="1" width="10" height="10" transform="rotate(45 6 6)" fill="currentColor" fillOpacity=".5" stroke="currentColor" strokeWidth="1.5" /></svg>
            IP-адрес
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 border-t-2 border-current border-dashed opacity-50 inline-block" />
            Глубина 2+
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-100 dark:border-white/[0.06] overflow-hidden bg-slate-50/50 dark:bg-white/[0.01]">
        <NetworkGraph
          nodes={res.graph.nodes}
          links={res.graph.links}
          onNodeClick={handleNodeClick}
          isDark={isDark}
        />
      </div>

      {/* Risk legend row */}
      <div className="flex flex-wrap items-center gap-3 mt-3 text-[10px] text-slate-400 dark:text-slate-500">
        {([['critical', '#f43f5e', 'Критический'], ['high', '#fb923c', 'Высокий'], ['medium', '#fbbf24', 'Средний'], ['low', '#34d399', 'Низкий']] as const).map(([, clr, lbl]) => (
          <span key={lbl} className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full inline-block" style={{ background: clr }} />
            {lbl}
          </span>
        ))}
        <span className="text-slate-300 dark:text-slate-600 ml-1">· Нажмите на домен для перехода</span>
      </div>
    </div>
  );
}

// ─── Tab: Scripts ─────────────────────────────────────────────────────────────

function ScriptsTab({ res }: { res: ResourceInfo }) {
  return (
    <div className="p-6">
      <div className="flex items-center gap-1.5 mb-4">
        <FileCode2 size={12} className="text-slate-400" />
        <span className="text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Скрипты · {res.scripts.length}
        </span>
      </div>
      <div className="rounded-lg border border-slate-100 dark:border-white/[0.06] overflow-hidden">
        <div className="grid grid-cols-[3fr_1fr_1fr_1.4fr] bg-slate-50 dark:bg-white/[0.02] border-b border-slate-100 dark:border-white/[0.06]">
          {['Скрипт (URL)', 'Тип', 'Статус', 'Хэш'].map(col => (
            <div key={col} className="px-4 py-2.5 text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500">{col}</div>
          ))}
        </div>
        {res.scripts.map((row, i) => (
          <div key={row.id}
            className={`grid grid-cols-[3fr_1fr_1fr_1.4fr] items-center hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors ${i < res.scripts.length - 1 ? 'border-b border-slate-50 dark:border-white/[0.04]' : ''}`}>
            <div className="px-4 py-3 min-w-0 flex items-center gap-2">
              <FileCode2 size={11} className="text-slate-400 flex-none" />
              <span className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate" title={row.url}>{row.url}</span>
            </div>
            <div className="px-4 py-3"><span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{row.type}</span></div>
            <div className="px-4 py-3"><ScriptStatusBadge status={row.status} /></div>
            <div className="px-4 py-3 flex items-center gap-1.5">
              <Hash size={10} className="text-slate-400 flex-none" />
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{row.hash}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Tab: WARC Files ──────────────────────────────────────────────────────────

function WarcTab({ res }: { res: ResourceInfo }) {
  return (
    <div className="p-6">
      <div className="flex items-center gap-1.5 mb-4">
        <Archive size={12} className="text-slate-400" />
        <span className="text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500">WARC файлы · {res.warcs.length}</span>
      </div>

      <div className="rounded-lg border border-slate-100 dark:border-white/[0.06] overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-[3fr_1fr_1.8fr_auto] items-center bg-slate-50 dark:bg-white/[0.02] border-b border-slate-100 dark:border-white/[0.06]">
          <div className="px-4 py-2.5 text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500">Название файла</div>
          <div className="py-2.5 text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500">Размер</div>
          <div className="py-2.5 text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500">Дата создания</div>
          <div className="px-3 py-2.5 text-[10px] uppercase tracking-widest text-slate-400 dark:text-slate-500" />
        </div>

        {res.warcs.map((warc, i) => (
          <div
            key={i}
            className={`grid grid-cols-[3fr_1fr_1.8fr_auto] items-center hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors ${i < res.warcs.length - 1 ? 'border-b border-slate-50 dark:border-white/[0.04]' : ''}`}>
            {/* Filename */}
            <div className="px-4 py-3 min-w-0 flex items-center gap-2">
              <Archive size={14} className="text-slate-400 flex-none" />
              <span className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate" title={warc.filename}>{warc.filename}</span>
            </div>
            {/* Size */}
            <div className="px-4 py-3">
              <span className="text-xs text-slate-600 dark:text-slate-300 font-mono">{warc.size}</span>
            </div>
            {/* Date */}
            <div className="px-4 py-3">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{warc.date}</span>
            </div>
            {/* Download icon */}
            <div className="px-3 py-3 flex justify-end">
              <button
                className="p-1.5 rounded-md text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-all"
                title="Скачать">
                <Download size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
}

// ─── Crawler Widget ───────────────────────────────────────────────────────────

const TABS = [
  { value: 'resources',   label: 'Связанные ресурсы',   icon: Globe     },
  { value: 'main',        label: 'Основная информация', icon: Info      },
  { value: 'screenshots', label: 'Скриншоты',           icon: ImageIcon },
  { value: 'warc',        label: 'WARC файлы',          icon: Archive   },
  { value: 'scripts',     label: 'Скрипты',             icon: FileCode2 },
];

export function CrawlerWidget() {
  const [currentDomain, setCurrentDomain] = useState(ROOT_DOMAIN);
  const [history,       setHistory]       = useState<string[]>([]);
  const [activeTab,     setActiveTab]     = useState('main');
  const prevDomain = useRef(currentDomain);

  const res = getResource(currentDomain);

  const handleNavigate = useCallback((domain: string) => {
    if (domain === currentDomain) return;

    if (domain === ROOT_DOMAIN) {
      // returning to the initial resource — clear navigation history
      setHistory([]);
      setCurrentDomain(domain);
      setActiveTab('resources');
      return;
    }

    setHistory(h => [...h, currentDomain]);
    setCurrentDomain(domain);
    // stay on resources tab so user sees the new graph immediately
    setActiveTab('resources');
  }, [currentDomain]);

  const handleBack = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory(h => h.slice(0, -1));
    setCurrentDomain(prev);
    setActiveTab('resources');
  }, [history]);

  // Reset screenshots on domain change
  useEffect(() => { prevDomain.current = currentDomain; }, [currentDomain]);

  return (
    <div className="w-full max-w-[960px] rounded-xl border border-slate-200 dark:border-[#30363d] bg-white dark:bg-[#161b22] shadow-xl shadow-slate-200/50 dark:shadow-black/30">

      {/* ── Header ── */}
      <div className="px-5 py-3.5 border-b border-slate-100 dark:border-[#21262d] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Back button — only shown when navigated */}
          {history.length > 0 && (
            <button
              onClick={handleBack}
              title="Назад"
              className="w-7 h-7 rounded-lg flex items-center justify-center border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5 hover:text-slate-700 dark:hover:text-slate-200 transition-all flex-none"
            >
              <ArrowLeft size={13} />
            </button>
          )}

          {/* Domain icon */}
          <div className="w-7 h-7 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center flex-none">
            <Globe size={13} className="text-cyan-600 dark:text-cyan-400" />
          </div>

          {/* Domain name */}
          <span className="text-sm text-slate-800 dark:text-slate-100 font-medium font-mono truncate">
            {currentDomain}
          </span>
        </div>

        {/* Last check */}
        <div className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500 flex-none">
          <Clock size={11} />
          <span>Последняя проверка: <span className="text-slate-600 dark:text-slate-300">{res.lastCheck}</span></span>
        </div>
      </div>

      {/* ── Tabs ── */}
      <TabsPrimitive.Root value={activeTab} onValueChange={setActiveTab}>
        <TabsPrimitive.List className="flex border-b border-slate-100 dark:border-[#21262d] px-2">
          {TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <TabsPrimitive.Trigger key={tab.value} value={tab.value}
                className="relative flex items-center gap-1.5 px-3.5 py-3 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 border-b-2 border-transparent transition-all duration-150 outline-none data-[state=active]:text-cyan-600 dark:data-[state=active]:text-cyan-400 data-[state=active]:border-cyan-500 data-[state=active]:bg-cyan-50/50 dark:data-[state=active]:bg-cyan-500/[0.05] rounded-t-md whitespace-nowrap">
                <Icon size={12} />
                {tab.label}
              </TabsPrimitive.Trigger>
            );
          })}
        </TabsPrimitive.List>

        {/* Fixed-height scrollable content — height stays constant across all tabs */}
        <div className="h-[460px] overflow-y-auto widget-scroll">
          <TabsPrimitive.Content value="main"        className="outline-none"><MainInfoTab       res={res} /></TabsPrimitive.Content>
          <TabsPrimitive.Content value="screenshots" className="outline-none"><ScreenshotsTab    res={res} /></TabsPrimitive.Content>
          <TabsPrimitive.Content value="resources"   className="outline-none"><ResourcesGraphTab res={res} onNavigate={handleNavigate} /></TabsPrimitive.Content>
          <TabsPrimitive.Content value="scripts"     className="outline-none"><ScriptsTab        res={res} /></TabsPrimitive.Content>
          <TabsPrimitive.Content value="warc"        className="outline-none"><WarcTab           res={res} /></TabsPrimitive.Content>
        </div>
      </TabsPrimitive.Root>
    </div>
  );
}

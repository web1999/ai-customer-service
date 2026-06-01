export const widgetStyles = `
  :host {
    all: initial;
  }

  * {
    box-sizing: border-box;
  }

  .acw-shell {
    --acw-primary: #2563eb;
    --acw-teal: #0f766e;
    --acw-ink: #1e293b;
    --acw-muted: #64748b;
    --acw-line: rgba(15, 23, 42, 0.08);
    --acw-panel: #ffffff;
    --acw-surface: #f8fafc;
    --acw-radius: 20px;
    position: fixed;
    right: 24px;
    bottom: 24px;
    z-index: 2147483000;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
    color: var(--acw-ink);
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  /* ── Launcher ── */

  .acw-launcher {
    width: 56px;
    height: 56px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    cursor: pointer;
    color: #ffffff;
    position: relative;
    background: var(--acw-primary);
    box-shadow:
      0 4px 12px color-mix(in srgb, var(--acw-primary) 30%, transparent),
      0 16px 40px color-mix(in srgb, var(--acw-primary) 20%, transparent);
    display: grid;
    place-items: center;
    transition: transform 280ms cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 280ms ease;
  }

  .acw-launcher::after {
    content: "";
    position: absolute;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    border: 2px solid color-mix(in srgb, var(--acw-primary) 25%, transparent);
    animation: acw-pulse 3s cubic-bezier(0.4, 0, 0.2, 1) infinite;
  }

  .acw-launcher:hover {
    transform: translateY(-3px) scale(1.04);
    box-shadow:
      0 8px 20px color-mix(in srgb, var(--acw-primary) 35%, transparent),
      0 20px 48px color-mix(in srgb, var(--acw-primary) 24%, transparent);
  }

  .acw-launcher:active {
    transform: translateY(-1px) scale(0.98);
  }

  .acw-launcher svg,
  .acw-icon-button svg {
    width: 24px;
    height: 24px;
    display: block;
  }

  /* ── Panel ── */

  .acw-panel {
    width: min(400px, calc(100vw - 32px));
    height: min(680px, calc(100vh - 112px));
    min-height: 500px;
    position: absolute;
    right: 0;
    bottom: 72px;
    display: grid;
    grid-template-rows: auto 1fr auto;
    overflow: hidden;
    border: 1px solid rgba(15, 23, 42, 0.06);
    border-radius: var(--acw-radius);
    background: var(--acw-panel);
    box-shadow:
      0 0 0 1px rgba(15, 23, 42, 0.04),
      0 4px 6px -1px rgba(15, 23, 42, 0.06),
      0 20px 50px -12px rgba(15, 23, 42, 0.18),
      0 40px 80px -20px rgba(15, 23, 42, 0.12);
    transform: translateY(12px) scale(0.97);
    opacity: 0;
    pointer-events: none;
    transition: transform 300ms cubic-bezier(0.16, 1, 0.3, 1), opacity 250ms ease;
    transform-origin: right bottom;
  }

  .acw-shell.is-open .acw-panel {
    transform: translateY(0) scale(1);
    opacity: 1;
    pointer-events: auto;
  }

  .acw-shell.is-open .acw-launcher {
    transform: scale(0.9);
    box-shadow:
      0 2px 8px color-mix(in srgb, var(--acw-primary) 20%, transparent);
  }

  /* ── Header ── */

  .acw-header {
    padding: 20px 20px 16px;
    color: #ffffff;
    background: linear-gradient(135deg, var(--acw-primary), color-mix(in srgb, var(--acw-primary) 75%, var(--acw-teal)));
    position: relative;
    overflow: hidden;
  }

  .acw-header::before {
    content: "";
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse 60% 80% at 90% 10%, rgba(255,255,255,0.12), transparent),
      radial-gradient(ellipse 50% 60% at 10% 90%, rgba(255,255,255,0.06), transparent);
    pointer-events: none;
  }

  .acw-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    position: relative;
    z-index: 1;
  }

  .acw-title-block {
    min-width: 0;
  }

  .acw-title {
    font-size: 16px;
    line-height: 22px;
    font-weight: 600;
    letter-spacing: -0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .acw-subtitle {
    margin-top: 5px;
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    line-height: 16px;
    color: rgba(255, 255, 255, 0.78);
    font-weight: 400;
  }

  .acw-status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #6ee7b7;
    box-shadow: 0 0 0 3px rgba(110, 231, 183, 0.2);
    animation: acw-dot-glow 2.4s ease-in-out infinite;
  }

  .acw-icon-button {
    width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    border-radius: 10px;
    color: #ffffff;
    background: rgba(255, 255, 255, 0.14);
    cursor: pointer;
    display: grid;
    place-items: center;
    transition: background 200ms ease, transform 200ms ease;
    flex-shrink: 0;
  }

  .acw-icon-button:hover {
    background: rgba(255, 255, 255, 0.24);
    transform: scale(1.06);
  }

  .acw-icon-button:active {
    transform: scale(0.95);
  }

  /* ── Messages ── */

  .acw-messages {
    min-height: 0;
    overflow-y: auto;
    padding: 20px 18px;
    scroll-behavior: smooth;
    background: var(--acw-surface);
  }

  .acw-messages::-webkit-scrollbar {
    width: 5px;
  }

  .acw-messages::-webkit-scrollbar-track {
    background: transparent;
  }

  .acw-messages::-webkit-scrollbar-thumb {
    background: rgba(15, 23, 42, 0.12);
    border-radius: 10px;
  }

  .acw-messages::-webkit-scrollbar-thumb:hover {
    background: rgba(15, 23, 42, 0.22);
  }

  .acw-message {
    display: flex;
    margin-bottom: 16px;
  }

  .acw-message.is-user {
    justify-content: flex-end;
  }

  .acw-bubble {
    max-width: 82%;
    border-radius: 16px;
    padding: 10px 14px;
    font-size: 14px;
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  .acw-message.is-assistant .acw-bubble {
    color: var(--acw-ink);
    background: #ffffff;
    border: 1px solid var(--acw-line);
    border-top-left-radius: 4px;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
  }

  .acw-message.is-user .acw-bubble {
    color: #ffffff;
    background: var(--acw-primary);
    border-top-right-radius: 4px;
    box-shadow: 0 2px 8px color-mix(in srgb, var(--acw-primary) 20%, transparent);
  }

  .acw-message.is-error .acw-bubble {
    color: #b91c1c;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-top-left-radius: 4px;
  }

  /* ── Thinking ── */

  .acw-thinking {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 22px;
    padding: 0 2px;
  }

  .acw-thinking i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--acw-primary) 60%, #94a3b8);
    animation: acw-thinking 1.2s ease-in-out infinite;
  }

  .acw-thinking i:nth-child(2) {
    animation-delay: 160ms;
  }

  .acw-thinking i:nth-child(3) {
    animation-delay: 320ms;
  }

  /* ── Human handoff ── */

  .acw-human {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--acw-line);
    color: var(--acw-teal);
    font-size: 13px;
    line-height: 18px;
  }

  /* ── Composer ── */

  .acw-composer {
    padding: 14px 16px 16px;
    border-top: 1px solid var(--acw-line);
    background: #ffffff;
  }

  .acw-composer-inner {
    min-height: 48px;
    display: grid;
    grid-template-columns: 1fr 40px;
    gap: 8px;
    align-items: end;
    border: 1.5px solid rgba(15, 23, 42, 0.1);
    border-radius: 14px;
    background: var(--acw-surface);
    padding: 8px 8px 8px 14px;
    transition: border-color 200ms ease, box-shadow 200ms ease;
  }

  .acw-composer-inner:focus-within {
    border-color: color-mix(in srgb, var(--acw-primary) 50%, transparent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--acw-primary) 10%, transparent);
  }

  .acw-input {
    width: 100%;
    min-height: 28px;
    max-height: 96px;
    resize: none;
    border: 0;
    outline: 0;
    padding: 6px 0;
    color: var(--acw-ink);
    background: transparent;
    font: inherit;
    font-size: 14px;
    line-height: 20px;
  }

  .acw-input::placeholder {
    color: #94a3b8;
  }

  .acw-send {
    width: 40px;
    height: 40px;
    padding: 0;
    border: 0;
    border-radius: 12px;
    color: #ffffff;
    background: var(--acw-primary);
    cursor: pointer;
    display: grid;
    place-items: center;
    transition: transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 200ms ease, background 200ms ease, box-shadow 200ms ease;
    flex-shrink: 0;
  }

  .acw-send:hover:not(:disabled) {
    transform: scale(1.06);
    box-shadow: 0 2px 8px color-mix(in srgb, var(--acw-primary) 30%, transparent);
  }

  .acw-send:active:not(:disabled) {
    transform: scale(0.94);
  }

  .acw-send:disabled {
    cursor: not-allowed;
    opacity: 0.35;
    transform: none;
  }

  .acw-send.is-stop {
    background: #334155;
  }

  .acw-send svg {
    width: 18px;
    height: 18px;
  }

  /* ── Animations ── */

  @keyframes acw-pulse {
    0% {
      transform: scale(1);
      opacity: 0.6;
    }
    70%, 100% {
      transform: scale(1.8);
      opacity: 0;
    }
  }

  @keyframes acw-thinking {
    0%, 100% {
      transform: translateY(0);
      opacity: 0.4;
    }
    50% {
      transform: translateY(-5px);
      opacity: 1;
    }
  }

  @keyframes acw-dot-glow {
    0%, 100% {
      opacity: 1;
    }
    50% {
      opacity: 0.5;
    }
  }

  /* ── Responsive ── */

  @media (max-width: 520px) {
    .acw-shell {
      right: 12px;
      bottom: 12px;
    }

    .acw-panel {
      position: fixed;
      left: 8px;
      right: 8px;
      bottom: 80px;
      width: auto;
      height: min(640px, calc(100dvh - 100px));
      min-height: 0;
      border-radius: 18px;
    }

    .acw-shell.is-kb-open .acw-panel {
      bottom: 0;
      left: 0;
      right: 0;
      height: calc(var(--acw-vh, 100dvh));
      border-radius: 0;
    }

    .acw-bubble {
      max-width: 88%;
    }

    .acw-header {
      padding: 16px 16px 14px;
      flex-shrink: 0;
    }

    .acw-messages {
      padding: 16px 14px;
      -webkit-overflow-scrolling: touch;
    }

    .acw-composer {
      padding: 10px 12px 12px;
      flex-shrink: 0;
    }
  }
`;

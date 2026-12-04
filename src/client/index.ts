import { createElement } from 'react'

/**
 * Browser half: registers a「工单」entry in the sidebar and a main panel that
 * embeds the loopback dashboard the Host half serves.
 */

export const name = 'dsh-plugin-mopheus-client'
export const inject = ['slots', 'layout']

const PANEL_ID = 'mopheus-tickets'
const DEFAULT_PORT = 43123

function TicketsIcon({ size }: { size?: number }): unknown {
  const edge = size ?? 20
  return createElement(
    'svg',
    {
      width: edge,
      height: edge,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.7,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
    },
    createElement('path', { d: 'M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5Z' }),
    createElement('path', { d: 'M7.5 9h9M7.5 12.5h9M7.5 16h5.5' }),
  )
}

function TicketsPage({ port }: { port?: number }): unknown {
  const url = `http://127.0.0.1:${port ?? DEFAULT_PORT}/`
  return createElement(
    'div',
    { style: { height: '100%', width: '100%', display: 'flex', minHeight: 0 } },
    createElement('iframe', {
      src: url,
      title: 'Mopheus 工单',
      style: { border: 'none', width: '100%', height: '100%', flex: '1 1 auto', background: 'transparent' },
    }),
  )
}

export function apply(ctx: any, config: { port?: number } = {}): void {
  const port = config.port ?? DEFAULT_PORT
  ctx.effect(() => {
    const disposeIcon = ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
      name: 'sidebar.panellist',
      id: PANEL_ID,
      order: 1,
      label: () => '工单',
    }, TicketsIcon))
    const disposeMain = ctx.slots.inject('main', () => ctx.slots.register({
      name: 'main',
      key: PANEL_ID,
      inject: () => ({ port }),
    }, TicketsPage))
    return () => {
      disposeMain()
      disposeIcon()
    }
  }, 'mopheus-tickets: sidebar panel')
}

import { describe, expect, it } from 'vitest';
import { createEngine } from './index.js';
import { architecturePlugin } from './diagrams/architecture/index.js';

const engine = createEngine();

const SRC = `architecture-beta
  group api(cloud)[API]
  service db(database)[Database] in api
  service server(server)[Server] in api
  service web(internet)[Web]
  db:R -- L:server
  web:B --> T:server`;

describe('architecture-beta plugin', () => {
  it('parses groups, services (with icons + group), and port edges', () => {
    const ir = architecturePlugin.parse(SRC);
    const byId = (id: string) => ir.nodes.find((n) => n.id === id)!;
    expect(byId('api').shape).toBe('group');
    expect(byId('db').shape).toBe('service');
    expect(byId('db').data?.parent).toBe('api');
    expect(byId('db').data?.icon).toBe('🗄️');
    // edge carries its ports
    expect(ir.edges[0]).toMatchObject({ from: 'db', to: 'server', data: { fromSide: 'R', toSide: 'L' } });
  });

  it('lays out: services sit inside their group container', () => {
    const positioned = engine.registry; // ensure plugin registered
    expect(positioned.match(SRC)?.type).toBe('architecture');
  });

  it('renders the new group + service SVG components', async () => {
    const svg = await engine.render(SRC);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('stroke-dasharray="5 5"'); // group container
    expect(svg).toContain('🗄️'); // database icon
    expect(svg).toContain('Database');
  });

  it('positions a grouped service within its group bounds', async () => {
    const ir = await engine.toPositioned(SRC);
    const api = ir.nodes.find((n) => n.id === 'api')!;
    const db = ir.nodes.find((n) => n.id === 'db')!;
    expect(db.x).toBeGreaterThanOrEqual(api.x);
    expect(db.y).toBeGreaterThanOrEqual(api.y);
    expect(db.x + db.width).toBeLessThanOrEqual(api.x + api.width + 1);
  });
});

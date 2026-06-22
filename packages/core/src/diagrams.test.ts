import { describe, expect, it } from 'vitest';
import { createEngine } from './index.js';
import { classPlugin } from './diagrams/class/index.js';
import { statePlugin } from './diagrams/state/index.js';

const engine = createEngine();

describe('state diagram plugin', () => {
  const SRC = `stateDiagram-v2
    [*] --> Idle
    Idle --> Running : start
    Running --> Idle : stop
    Running --> [*]`;

  it('parses states, transitions, and [*] pseudo-states', () => {
    const ir = statePlugin.parse(SRC);
    expect(ir.nodes.find((n) => n.id === 'Idle')).toBeTruthy();
    expect(ir.nodes.find((n) => n.id === '__start')?.shape).toBe('circle');
    expect(ir.nodes.find((n) => n.id === '__end')?.shape).toBe('circle');
    expect(ir.edges).toContainEqual(expect.objectContaining({ from: 'Idle', to: 'Running', label: 'start' }));
  });

  it('renders headless', async () => {
    expect((await engine.render(SRC)).startsWith('<svg')).toBe(true);
  });
});

describe('class diagram plugin', () => {
  const SRC = `classDiagram
    class Animal {
      +String name
      +makeSound() void
    }
    Animal <|-- Dog : extends
    Animal *-- Leg
    Dog ..> Bone`;

  it('parses classes, members, and typed relationships', () => {
    const ir = classPlugin.parse(SRC);
    const animal = ir.nodes.find((n) => n.id === 'Animal')!;
    expect(animal.data?.members).toEqual(['+String name', '+makeSound() void']);
    expect(ir.nodes.map((n) => n.id).sort()).toEqual(['Animal', 'Bone', 'Dog', 'Leg']);
    expect(ir.edges).toContainEqual(expect.objectContaining({ from: 'Animal', to: 'Dog', label: 'extends' }));
    // relationship label falls back to the operator's meaning when none given
    expect(ir.edges.find((e) => e.to === 'Leg')?.label).toBe('composition');
  });

  it('renders headless', async () => {
    expect((await engine.render(SRC)).startsWith('<svg')).toBe(true);
  });

  it('engine routes the right plugin by header', async () => {
    expect(engine.registry.match('classDiagram\n class A')?.type).toBe('class');
    expect(engine.registry.match('stateDiagram-v2\n [*] --> A')?.type).toBe('state');
  });
});

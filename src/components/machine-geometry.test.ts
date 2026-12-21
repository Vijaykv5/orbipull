import { expect, test } from 'bun:test';
import { machineGeometry } from './machine-geometry';

test('the mesh contains exactly 70 cyan, 20 blue, 8 purple, and 2 black/gold capsules', () => {
  const mesh = machineGeometry();
  const counts = [0, 0, 0, 0];
  for (let offset = 0; offset < mesh.vertices.length; offset += 8) {
    const material = mesh.vertices[offset + 6];
    if (material >= 4 && material <= 7) counts[material - 4]++;
  }
  expect(counts.map(n => n / (19 * 13))).toEqual([70, 20, 8, 2]);
  // The mobile renderer uses 16-bit mesh indices: catch truncation as geometry grows.
  const vertices = mesh.vertices.length / 8;
  expect(vertices).toBeLessThan(65536);
  for (const index of mesh.indices) if (index >= vertices) throw new Error('Mesh index out of range');
  expect(mesh.solidCount).toBeLessThan(mesh.indices.length);
  expect(machineGeometry()).toBe(mesh);
});

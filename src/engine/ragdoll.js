// =============================================================================
// RAGDOLL PHYSICS ENGINE — Pedestrians go limp on impact
// Converts a pedestrian mesh into a multi-body ragdoll with CANNON joints.
// Creates realistic fall/fly/knockdown when hit by vehicles or bullets.
// =============================================================================

import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export class RagdollEngine {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.active = [];
    this.maxActive = 8; // limit concurrent ragdolls for perf
  }

  /** Convert a pedestrian into a ragdoll */
  create(pedMesh, position, velocity, opts = {}) {
    if (this.active.length >= this.maxActive) {
      // Remove oldest ragdoll
      const oldest = this.active.shift();
      this.remove(oldest);
    }

    const group = new THREE.Group();
    group.position.copy(position);
    this.scene.add(group);

    const bodies = [];
    const parts = [
      { name: 'head',   size: [0.12, 0.12, 0.12], offset: [0, 0.85, 0], mass: 3 },
      { name: 'torso',  size: [0.35, 0.45, 0.2],  offset: [0, 0.45, 0], mass: 8 },
      { name: 'armL',   size: [0.08, 0.3, 0.08],  offset: [0.22, 0.45, 0], mass: 2 },
      { name: 'armR',   size: [0.08, 0.3, 0.08],  offset: [-0.22, 0.45, 0], mass: 2 },
      { name: 'legL',   size: [0.1, 0.4, 0.1],    offset: [0.1, 0.1, 0], mass: 4 },
      { name: 'legR',   size: [0.1, 0.4, 0.1],    offset: [-0.1, 0.1, 0], mass: 4 },
    ];

    const mats = {
      skin: new THREE.MeshStandardMaterial({ color: 0xa67a54, roughness: 0.6 }),
      cloth: new THREE.MeshStandardMaterial({ color: pedMatColor(pedMesh), roughness: 0.75 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.8 }),
    };

    for (const p of parts) {
      const geo = new THREE.BoxGeometry(...p.size);
      const mat = p.name === 'head' ? mats.skin : (p.name.includes('arm') || p.name.includes('leg') ? mats.dark : mats.cloth);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.position.set(...p.offset);
      group.add(mesh);

      const body = new CANNON.Body({
        mass: p.mass,
        shape: new CANNON.Box(new CANNON.Vec3(p.size[0]/2, p.size[1]/2, p.size[2]/2)),
        position: new CANNON.Vec3(position.x + p.offset[0], position.y + p.offset[1], position.z + p.offset[2]),
        linearDamping: 0.4,
        angularDamping: 0.4,
      });
      // Apply impact velocity
      body.velocity.set(velocity.x, velocity.y, velocity.z);
      body.angularVelocity.set(
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8,
      );
      this.world.addBody(body);
      bodies.push({ mesh, body, offset: p.offset });
    }

    // Constrain parts together with cone twists
    const connect = (a, b, pivotA, pivotB) => {
      const c = new CANNON.ConeTwistConstraint(bodies[a].body, bodies[b].body, {
        pivotA: new CANNON.Vec3(...pivotA),
        pivotB: new CANNON.Vec3(...pivotB),
        twistAngle: 0.5,
        angle: 0.8,
      });
      this.world.addConstraint(c);
    };

    // head → torso
    connect(0, 1, [0, 0.25, 0], [0, 0.22, 0]);
    // arms → torso
    connect(2, 1, [0, 0.12, 0], [0.15, 0.2, 0]);
    connect(3, 1, [0, 0.12, 0], [-0.15, 0.2, 0]);
    // legs → torso
    connect(4, 1, [0, 0.18, 0], [0.08, -0.22, 0]);
    connect(5, 1, [0, 0.18, 0], [-0.08, -0.22, 0]);

    const ragdoll = { group, bodies, life: 15, fadeT: 12 };
    this.active.push(ragdoll);
    return ragdoll;
  }

  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const r = this.active[i];
      r.life -= dt;

      // Sync meshes to bodies
      for (const b of r.bodies) {
        b.mesh.position.copy(b.body.position);
        b.mesh.quaternion.copy(b.body.quaternion);
      }

      // Fade out after lifetime
      if (r.life < 3) {
        const opacity = Math.max(0, r.life / 3);
        r.group.traverse(m => {
          if (m.material) {
            m.material.transparent = true;
            m.material.opacity = opacity;
          }
        });
      }

      if (r.life <= 0) {
        this.remove(r);
        this.active.splice(i, 1);
      }
    }
  }

  remove(r) {
    for (const b of r.bodies) {
      this.world.removeBody(b.body);
    }
    // Remove constraints (find by body references)
    const constraints = this.world.constraints.filter(c =>
      r.bodies.some(b => c.bodyA === b.body || c.bodyB === b.body));
    for (const c of constraints) this.world.removeConstraint(c);
    this.scene.remove(r.group);
    r.group.traverse(m => {
      if (m.geometry) m.geometry.dispose();
    });
  }
}

function pedMatColor(mesh) {
  // Try to extract color from ped mesh material
  try {
    if (mesh && mesh.children) {
      for (const c of mesh.children) {
        if (c.material && c.material.color) return c.material.color.getHex();
      }
    }
  } catch (e) {}
  return 0x3a5a8a;
}

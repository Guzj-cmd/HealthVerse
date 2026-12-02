// Microsoft Rocketbox Male_Child_01_facial, MIT. Use the original complete
// rig, UVs and materials for every lesson. Copyright and license are in
// ../models/ROCKETBOX-LICENSE.md (relative to this module).
export function softenCharacter(root) {
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (material.map) material.map.anisotropy = 4;
    }
  });
  return root;
}

import source from "./data/showrooms.json";
import sizePolicy from "./data/showroom-sizes-2027.json";

const sizes = new Map(sizePolicy.showrooms.map(item => [item.cdsid, item.size]));
if (sizes.size !== 39 || source.showrooms.some(item => !sizes.has(item.cdsid))) {
  throw new Error("2027 showroom size mapping must cover all 39 showrooms");
}

// Apply the current peer-group policy without rewriting historical source scores.
export default {
  ...source,
  showrooms: source.showrooms.map(item => ({ ...item, size: sizes.get(item.cdsid)! })),
};

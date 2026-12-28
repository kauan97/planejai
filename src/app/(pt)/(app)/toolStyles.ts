import shared from "./prototipo.module.css";
import tool from "./tool.module.css";

/**
 * Class names for the tool's screens. The import order matters: the tool's rules come after the shared ones.
 * A class named in both files (a shared rule that mentions a tool class) carries both generated names.
 */
const styles: Record<string, string> = { ...shared };
for (const [name, value] of Object.entries(tool)) styles[name] = shared[name] ? `${shared[name]} ${value}` : value;

export default styles as Readonly<Record<string, string>>;

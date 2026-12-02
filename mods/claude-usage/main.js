// Claude Code usage for Herdr. One mod, three views, picked by where it is shown:
//   mod.open (a popup)                        the full breakdown     view.popup
//   props { view: "panel" } in a pane/block   a narrow panel         view.panel
//   a layout's floating block (placement())   an edge drawer         view.drawer
// Whichever copies are open, one of them collects (data.js); all of them draw.
import { View } from "gpui-kit";
import { props, placement, setShared } from "herdr";
import { Collector } from "./data.js";
import * as view from "./view.js";

export default class ClaudeUsage extends View {
  init(_props, cx) {
    this.props = props() ?? {};
    this.ui = { armed: null, stopping: null }; // the Interrupt button's state, this copy only
    this.collector = new Collector();
    this.collector.start(cx);
    // Opened by the sidebar button: say so, so a second click closes it.
    this.button = Boolean(this.props.overlay && this.props.view === "panel");
    if (this.button) setShared("claude-usage.button", { overlay: this.props.overlay });
  }

  render() {
    const place = placement();
    if (place) return view.drawer(place);
    if (this.props.view === "panel") return view.panel(this.ui);
    if (this.props.view === "strip") return view.strip();
    return view.popup(this.props.overlay, this.ui);
  }

  async close() {
    if (this.button) setShared("claude-usage.button", { overlay: null, closed: Date.now() });
    await this.collector.release();
  }
}

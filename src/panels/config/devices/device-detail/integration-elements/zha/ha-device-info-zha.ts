import type { ContextType } from "@lit/context";
import type { CSSResultGroup, PropertyValues } from "lit";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import { consume } from "../../../../../../common/decorators/consume";
import { consumeLocalize } from "../../../../../../common/decorators/consume-context-entry";
import type { LocalizeFunc } from "../../../../../../common/translations/localize";
import "../../../../../../components/ha-expansion-panel";
import {
  apiContext,
  entitiesContext,
  statesContext,
} from "../../../../../../data/context";
import type { DeviceRegistryEntry } from "../../../../../../data/device/device_registry";
import type { ZHADevice } from "../../../../../../data/zha";
import { fetchZHADevice, ZHADeviceType } from "../../../../../../data/zha";
import { haStyle } from "../../../../../../resources/styles";
import {
  computeZHADeviceType,
  formatAsPaddedHex,
  formatGreenPowerSrcId,
} from "../../../../integrations/integration-panels/zha/functions";

@customElement("ha-device-info-zha")
export class HaDeviceInfoZha extends LitElement {
  @property({ attribute: false }) public device!: DeviceRegistryEntry;

  @state() @consumeLocalize() private _localize!: LocalizeFunc;

  @consume({ context: apiContext, subscribe: true })
  private _api!: ContextType<typeof apiContext>;

  @state()
  @consume({ context: entitiesContext, subscribe: true })
  private _entities!: ContextType<typeof entitiesContext>;

  @state()
  @consume({ context: statesContext, subscribe: true })
  private _states!: ContextType<typeof statesContext>;

  @state() private _zhaDevice?: ZHADevice;

  @state() private _lastFetch = 0;

  @state() private _expanded =
    localStorage.getItem("zha-device-info-expanded") === "true";

  protected updated(changedProperties: PropertyValues) {
    super.updated(changedProperties);
    if (changedProperties.has("device")) {
      this._fetchDevice();
      return;
    }

    if (
      (changedProperties.has("_states") ||
        changedProperties.has("_entities")) &&
      this.device
    ) {
      this._checkEntityUpdates();
    }
  }

  private _checkEntityUpdates() {
    const entities = Object.values(this._entities ?? {}).filter(
      (ent) => ent.device_id === this.device.id
    );

    for (const ent of entities) {
      const stateObj = this._states?.[ent.entity_id];
      if (stateObj) {
        const lastUpdated = new Date(stateObj.last_updated).getTime();
        if (lastUpdated > this._lastFetch) {
          this._fetchDevice();
          return;
        }
      }
    }
  }

  private _fetchDevice() {
    const zigbeeConnection = this.device.connections.find(
      (conn) => conn[0] === "zigbee"
    );
    if (!zigbeeConnection) {
      return;
    }
    fetchZHADevice(this._api.callWS, zigbeeConnection[1]).then((device) => {
      this._zhaDevice = device;
      this._lastFetch = Date.now();
    });
  }

  protected render() {
    if (!this._zhaDevice) {
      return nothing;
    }
    const srcId = formatGreenPowerSrcId(this._zhaDevice);
    return html`
      <ha-expansion-panel
        header="Zigbee info"
        .expanded=${this._expanded}
        @expanded-changed=${this._handleExpandedChanged}
      >
        ${
          this._zhaDevice.device_type !== ZHADeviceType.GreenPower
            ? html`<div>Nwk: ${formatAsPaddedHex(this._zhaDevice.nwk)}</div>`
            : srcId
              ? html`<div>
                  ${this._localize("ui.panel.config.zha.device_page.src_id")}:
                  ${srcId}
                </div>`
              : html`<div>IEEE: ${this._zhaDevice.ieee}</div>`
        }
        <div>
          Device Type: ${computeZHADeviceType(this._zhaDevice, this._localize)}
        </div>
        <div>
          LQI:
          ${
            this._zhaDevice.lqi ||
            this._localize("ui.dialogs.zha_device_info.unknown")
          }
        </div>
        <div>
          RSSI:
          ${
            this._zhaDevice.rssi ||
            this._localize("ui.dialogs.zha_device_info.unknown")
          }
        </div>
        <div>
          ${this._localize("ui.dialogs.zha_device_info.last_seen")}:
          ${
            this._zhaDevice.last_seen ||
            this._localize("ui.dialogs.zha_device_info.unknown")
          }
        </div>
        <div>
          ${this._localize("ui.dialogs.zha_device_info.power_source")}:
          ${
            this._zhaDevice.power_source ||
            this._localize("ui.dialogs.zha_device_info.unknown")
          }
        </div>
        ${
          this._zhaDevice.quirk_applied
            ? html`
                <div>
                  ${this._localize("ui.dialogs.zha_device_info.quirk")}:
                  ${this._zhaDevice.quirk_class}
                </div>
              `
            : ""
        }
      </ha-expansion-panel>
    `;
  }

  private _handleExpandedChanged(ev: CustomEvent) {
    this._expanded = ev.detail.expanded;
    localStorage.setItem("zha-device-info-expanded", String(this._expanded));
  }

  static get styles(): CSSResultGroup {
    return [
      haStyle,
      css`
        h4 {
          margin-bottom: 4px;
        }
        div {
          word-break: break-all;
          margin-top: 2px;
        }
        ha-expansion-panel {
          --expansion-panel-summary-padding: 0;
          --expansion-panel-content-padding: 0;
          padding-top: 4px;
        }
      `,
    ];
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-device-info-zha": HaDeviceInfoZha;
  }
}

package main

import (
	"fmt"

	"github.com/egoist/mygo/ui"

	"github.com/elianiva/meiro/m3"
)

func (a *app) remoteCard(c *ui.Context) {
	a.settingsCard(c, "Remote play", m3.IconOpenInNew, func() {
		ui.Column(c).Gap(12).Children(func() {
			a.desktopSwitch(c, "Enable remote hub", "Play on your phone over Wi‑Fi or Tailscale. PC speakers mute while the phone page is open.",
				a.settings.RemoteEnabled, func(on bool) {
					a.settings.RemoteEnabled = on
					if !on {
						a.stopRemoteServer()
					}
					a.syncRemoteServer()
				})
			if !a.settings.RemoteEnabled {
				return
			}
			settingLabel(c, "Bookmark URL", "The address you open on your phone, often a Tailscale MagicDNS name.")
			ui.TextInputBase(c.Key("remote-url"), &a.settings.RemoteURL).
				Height(48).Padding(12, 16).Radius(m3.Medium).
				Label("Remote URL").Placeholder("http://your-pc.tailnet.ts.net:8765/remote/")
			if m3.Button(c, m3.ButtonSpec{Label: "Save URL", Kind: m3.Outlined}).Clicked() {
				a.saveSettings()
			}
			m3.Text(c, m3.BodySmall, fmt.Sprintf("Listening on port %d on this machine.", a.remotePort())).
				TextColor(m3.Of(c).Scheme.OnSurfaceVariant)
			if a.settings.RemoteToken != "" {
				settingLabel(c, "Bearer token", "Optional on a private tailnet. Paste into the remote page once, or open /remote/?token=…")
				m3.Text(c, m3.LabelMedium, a.settings.RemoteToken).Selectable().Key("remote-token")
			} else {
				m3.Text(c, m3.BodySmall, "No token — the hub accepts any client on your network or Tailscale.").
					TextColor(m3.Of(c).Scheme.OnSurfaceVariant)
			}
			if m3.Button(c, m3.ButtonSpec{Label: "Generate token", Kind: m3.Outlined}).Clicked() {
				a.stopRemoteServer()
				a.settings.RemoteToken = ""
				a.ensureRemoteToken()
				a.saveSettings()
				a.syncRemoteServer()
				a.notice = "Remote token set; add ?token=… to your phone bookmark"
			}
			if a.settings.RemoteToken != "" && m3.Button(c, m3.ButtonSpec{Label: "Clear token", Kind: m3.Outlined}).Clicked() {
				a.stopRemoteServer()
				a.settings.RemoteToken = ""
				a.saveSettings()
				a.syncRemoteServer()
				a.notice = "Token cleared — open /remote/ without ?token="
			}
		})
	})
}
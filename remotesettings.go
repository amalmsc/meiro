package main

import (
	"fmt"

	"github.com/egoist/mygo/ui"

	"github.com/elianiva/meiro/m3"
)

func (a *app) remoteCard(c *ui.Context) {
	a.settingsCard(c, "Remote play", m3.IconOpenInNew, func() {
		ui.Column(c).Gap(12).Children(func() {
			a.desktopSwitch(c, "Enable remote hub", "Control playback from your phone on Wi‑Fi or Tailscale. Proxied audio on the phone is not wired yet.",
				a.settings.RemoteEnabled, func(on bool) {
					a.settings.RemoteEnabled = on
					if on {
						a.ensureRemoteToken()
					} else {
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
				Label("Remote URL").Placeholder("https://your-pc.tailnet.ts.net:8765/remote/")
			if m3.Button(c, m3.ButtonSpec{Label: "Save URL", Kind: m3.Outlined}).Clicked() {
				a.saveSettings()
			}
			m3.Text(c, m3.BodySmall, fmt.Sprintf("Listening on port %d on this machine.", a.remotePort())).
				TextColor(m3.Of(c).Scheme.OnSurfaceVariant)
			if a.settings.RemoteToken != "" {
				settingLabel(c, "Bearer token", "Paste into the remote page once, or open /remote/?token=… on this host.")
				m3.Text(c, m3.LabelMedium, a.settings.RemoteToken).Selectable().Key("remote-token")
			}
			if m3.Button(c, m3.ButtonSpec{Label: "Regenerate token", Kind: m3.Outlined}).Clicked() {
				a.stopRemoteServer()
				a.settings.RemoteToken = ""
				a.ensureRemoteToken()
				a.saveSettings()
				a.syncRemoteServer()
				a.notice = "Remote token changed; update your phone bookmark"
			}
		})
	})
}
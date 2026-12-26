/**
 * ms-icon 的图标码表与自定义图标字体注册表。
 * 本文件由 reference/scripts/gen-icons.mjs 按 reference/icons/ 下的清单生成，不要手改。
 * 图标来自 Remix Icon 4.6.0（Apache-2.0）：默认无后缀为线性，加 -fill 为实心。
 */

/** 「|图标名:四位十六进制码点」依次排开；按名字查用 indexOf，比逐个比较省体积 */
const ICON_TABLE: string =
	'|add:e900|add-circle:e901|add-circle-fill:e902|airplane:e903|airplane-fill:e903|alarm:e904' +
	'|alarm-fill:e905|alert-circle:e906|alert-circle-fill:e907|analytics:e908|analytics-fill:e909|apps:e90a' +
	'|apps-fill:e90b|archive:e90c|archive-fill:e90d|arrow-back:e90e|arrow-down:e90f|arrow-forward:e910' +
	'|arrow-redo:e911|arrow-undo:e912|arrow-up:e913|at:e914|attach:e915|backspace:e916' +
	'|backspace-fill:e917|bag:e918|bag-fill:e919|ban:e91a|ban-fill:e91b|bar-chart:e91c' +
	'|bar-chart-fill:e91d|barcode:e91e|barcode-fill:e91f|basket:e920|basket-fill:e921|battery:e922' +
	'|battery-charging:e923|battery-charging-fill:e924|battery-fill:e925|bed:e926|bed-fill:e927|bicycle:e928' +
	'|bicycle-fill:e929|bluetooth:e92a|book:e92b|book-fill:e92c|bookmark:e92d|bookmark-fill:e92e' +
	'|briefcase:e92f|briefcase-fill:e930|brush:e931|brush-fill:e932|bug:e933|bug-fill:e934' +
	'|bulb:e935|bulb-fill:e936|business:e937|business-fill:e938|cafe:e939|cafe-fill:e93a' +
	'|calculator:e93b|calculator-fill:e93c|calendar:e93d|calendar-fill:e93e|call:e93f|call-fill:e940' +
	'|camera:e941|camera-fill:e942|car:e943|car-fill:e944|card:e945|card-fill:e946' +
	'|cart:e947|cart-fill:e948|cash:e949|cash-fill:e94a|chatbubble:e94b|chatbubble-ellipses:e94c' +
	'|chatbubble-ellipses-fill:e94d|chatbubble-fill:e94e|chatbubbles:e94f|chatbubbles-fill:e950|checkbox:e951|checkbox-fill:e952' +
	'|checkmark:e953|checkmark-circle:e954|checkmark-circle-fill:e955|checkmark-done:e956|chevron-back:e957|chevron-down:e958' +
	'|chevron-expand:e959|chevron-forward:e95a|chevron-up:e95b|clipboard:e95c|clipboard-fill:e95d|close:e95e' +
	'|close-circle:e95f|close-circle-fill:e960|cloud:e961|cloud-download:e962|cloud-download-fill:e963|cloud-fill:e964' +
	'|cloud-upload:e965|cloud-upload-fill:e966|cloudy:e967|cloudy-fill:e968|code-slash:e969|color-palette:e96a' +
	'|color-palette-fill:e96b|color-wand:e96c|color-wand-fill:e96d|compass:e96e|compass-fill:e96f|construct:e970' +
	'|construct-fill:e971|contract:e972|contrast:e973|contrast-fill:e974|copy:e975|copy-fill:e976' +
	'|create:e977|create-fill:e978|cube:e979|cube-fill:e97a|desktop:e97b|desktop-fill:e97c' +
	'|diamond:e97d|diamond-fill:e97e|document:e97f|document-fill:e980|document-text:e981|document-text-fill:e982' +
	'|download:e983|download-fill:e984|ellipsis-horizontal:e985|ellipsis-vertical:e986|expand:e987|extension-puzzle:e988' +
	'|extension-puzzle-fill:e989|eye:e98a|eye-fill:e98b|eye-off:e98c|eye-off-fill:e98d|file-tray:e98e' +
	'|file-tray-fill:e98f|filter:e990|filter-fill:e990|finger-print:e991|flag:e992|flag-fill:e993' +
	'|flame:e994|flame-fill:e995|flash:e996|flash-fill:e997|folder:e998|folder-fill:e999' +
	'|folder-open:e99a|folder-open-fill:e99b|funnel:e99c|funnel-fill:e99d|gamepad:e99e|gamepad-fill:e99f' +
	'|gift:e9a0|gift-fill:e9a1|git-branch:e9a2|git-branch-fill:e9a3|globe:e9a4|globe-fill:e9a5' +
	'|grid:e9a6|grid-fill:e9a7|happy:e9a8|happy-fill:e9a9|hardware-chip:e9aa|hardware-chip-fill:e9ab' +
	'|hashtag:e9ac|headset:e9ad|headset-fill:e9ae|heart:e9af|heart-fill:e9b0|help-circle:e9b1' +
	'|help-circle-fill:e9b2|home:e9b3|home-fill:e9b4|hourglass:e9b5|hourglass-fill:e9b6|image:e9b7' +
	'|image-fill:e9b8|images:e9b9|images-fill:e9ba|information-circle:e9bb|information-circle-fill:e9bc|key:e9bd' +
	'|key-fill:e9be|language:e9bf|laptop:e9c0|laptop-fill:e9c1|layers:e9c2|layers-fill:e9c3' +
	'|leaf:e9c4|leaf-fill:e9c5|link:e9c6|list:e9c7|locate:e9c8|locate-fill:e9c9' +
	'|location:e9ca|location-fill:e9cb|lock-closed:e9cc|lock-closed-fill:e9cd|lock-open:e9ce|lock-open-fill:e9cf' +
	'|log-in:e9d0|log-in-fill:e9d1|log-out:e9d2|log-out-fill:e9d3|logo-alipay:e9d4|logo-android:e9d5' +
	'|logo-apple:e9d6|logo-github:e9d7|logo-google:e9d8|logo-markdown:e9d9|logo-tiktok:e9da|logo-wechat:e9db' +
	'|mail:e9dc|mail-fill:e9dd|map:e9de|map-fill:e9df|medal:e9e0|medal-fill:e9e1' +
	'|medkit:e9e2|medkit-fill:e9e3|megaphone:e9e4|megaphone-fill:e9e5|menu:e9e6|mic:e9e7' +
	'|mic-fill:e9e8|mic-off:e9e9|mic-off-fill:e9ea|moon:e9eb|moon-fill:e9ec|move:e9ed' +
	'|musical-notes:e9ee|musical-notes-fill:e9ef|navigate:e9f0|navigate-fill:e9f1|newspaper:e9f2|newspaper-fill:e9f3' +
	'|notifications:e9f4|notifications-fill:e9f5|notifications-off:e9f6|notifications-off-fill:e9f7|open:e9f8|options:e9f9' +
	'|options-fill:e9fa|paper-plane:e9fb|paper-plane-fill:e9fc|pause:e9fd|pause-circle:e9fe|pause-circle-fill:e9ff' +
	'|pause-fill:e9fd|pencil:ea00|pencil-fill:ea01|people:ea02|people-fill:ea03|percent:ea04' +
	'|person:ea05|person-add:ea06|person-add-fill:ea07|person-circle:ea08|person-circle-fill:ea09|person-fill:ea0a' +
	'|phone-portrait:ea0b|phone-portrait-fill:ea0c|pie-chart:ea0d|pie-chart-fill:ea0e|pin:ea0f|pin-fill:ea10' +
	'|play:ea11|play-circle:ea12|play-circle-fill:ea13|play-fill:ea14|power:ea15|pricetag:ea16' +
	'|pricetag-fill:ea17|print:ea18|print-fill:ea19|pulse:ea1a|qr-code:ea1b|qr-code-fill:ea1c' +
	'|radio-off:ea1d|radio-off-fill:ea1e|radio-on:ea1f|radio-on-fill:ea20|rainy:ea21|rainy-fill:ea22' +
	'|receipt:ea23|receipt-fill:ea24|refresh:ea25|reload:ea26|remove:ea27|remove-circle:ea28' +
	'|remove-circle-fill:ea29|restaurant:ea2a|restaurant-fill:ea2b|ribbon:ea2c|ribbon-fill:ea2d|rocket:ea2e' +
	'|rocket-fill:ea2f|sad:ea30|sad-fill:ea31|save:ea32|save-fill:ea33|scan:ea34' +
	'|scan-fill:ea35|school:ea36|school-fill:ea37|search:ea38|search-fill:ea39|send:ea3a' +
	'|send-fill:ea3b|server:ea3c|server-fill:ea3d|settings:ea3e|settings-fill:ea3f|shapes:ea40' +
	'|shapes-fill:ea41|share:ea42|share-fill:ea43|share-social:ea44|share-social-fill:ea45|shield:ea46' +
	'|shield-checkmark:ea47|shield-checkmark-fill:ea48|shield-fill:ea49|skip-up:ea4a|sort-asc:ea4b|sort-desc:ea4c' +
	'|sparkles:ea4d|sparkles-fill:ea4e|speedometer:ea4f|speedometer-fill:ea50|star:ea51|star-fill:ea52' +
	'|star-half:ea53|star-half-fill:ea53|stop:ea54|stop-fill:ea55|storefront:ea56|storefront-fill:ea57' +
	'|sunny:ea58|sunny-fill:ea59|swap-horizontal:ea5a|swap-vertical:ea5b|sync:ea5c|terminal:ea5d' +
	'|terminal-fill:ea5e|text:ea5f|thumbs-down:ea60|thumbs-down-fill:ea61|thumbs-up:ea62|thumbs-up-fill:ea63' +
	'|ticket:ea64|ticket-fill:ea65|time:ea66|time-fill:ea67|timer:ea68|timer-fill:ea69' +
	'|toggle:ea6a|toggle-fill:ea6b|trash:ea6c|trash-fill:ea6d|trophy:ea6e|trophy-fill:ea6f' +
	'|upload:ea70|upload-fill:ea71|videocam:ea72|videocam-fill:ea73|volume-high:ea74|volume-high-fill:ea75' +
	'|volume-mute:ea76|volume-mute-fill:ea77|wallet:ea78|wallet-fill:ea79|warning:ea7a|warning-fill:ea7b' +
	'|water:ea7c|water-fill:ea7d|wifi:ea7e|wifi-fill:ea7f|'

/** 「|别名:标准名」。兼容旧版 -outline / RemixIcon 原始名 */
const ICON_ALIASES: string =
	'|add-circle-line:add-circle|add-circle-outline:add-circle|add-line:add|add-outline:add|alert-circle-outline:alert-circle|alert-line:warning' +
	'|alipay-line:logo-alipay|app:grid|apps-line:grid|arrow-down-s-line:chevron-down|arrow-left-s-line:chevron-back|arrow-right-s-line:chevron-forward' +
	'|arrow-up-s-line:chevron-up|article-line:document-text|at-line:at|at-outline:at|attach-outline:attach|attachment-line:attach' +
	'|bag-handle:bag|bag-handle-outline:bag|bank-card-line:card|bar-chart-line:bar-chart|bar-chart-outline:bar-chart|battery-half:battery' +
	'|battery-half-outline:battery|battery-line:battery|bed-outline:bed|bookmark-line:bookmark|bookmark-outline:bookmark|build:construct' +
	'|cafe-outline:cafe|calendar-line:calendar|calendar-outline:calendar|call-outline:call|camera-line:camera|camera-outline:camera' +
	'|car-line:car|car-outline:car|card-outline:card|chat-3-line:chatbubble|chatbubble-outline:chatbubble|chatbubbles-outline:chatbubbles' +
	'|check-double-line:checkmark-done|check-line:checkmark|checkbox-circle-line:checkmark-circle|checkmark-circle-outline:checkmark-circle|checkmark-outline:checkmark|chevron-back-outline:chevron-back' +
	'|chevron-down-outline:chevron-down|chevron-forward-outline:chevron-forward|chevron-up-outline:chevron-up|clipboard-outline:clipboard|close-circle-line:close-circle|close-circle-outline:close-circle' +
	'|close-line:close|close-outline:close|cloud-line:cloud|cloud-outline:cloud|code-line:code-slash|code-slash-outline:code-slash' +
	'|color-wand-outline:color-wand|contrast-outline:contrast|copy-outline:copy|coupon-line:ticket|create-outline:create|cube-outline:cube' +
	'|cup-line:cafe|customer-service-line:headset|dashboard-line:speedometer|delete-bin-line:trash|diamond-outline:diamond|document-outline:document' +
	'|document-text-outline:document-text|download-line:download|download-outline:download|drag-move-line:move|edit-line:create|emotion-line:happy' +
	'|error-warning-line:alert-circle|exchange-line:swap-horizontal|expand-outline:expand|external-link-line:open|eye-line:eye|eye-off-line:eye-off' +
	'|eye-off-outline:eye-off|eye-outline:eye|file-copy-line:copy|file-line:document|file-tray-outline:file-tray|filter-line:funnel' +
	'|filter-outline:filter|fire-line:flame|flag-line:flag|flag-outline:flag|flame-outline:flame|flash-outline:flash' +
	'|flashlight-line:flash|folder-line:folder|folder-outline:folder|font-size:text|fullscreen-line:expand|funnel-outline:funnel' +
	'|gift-line:gift|gift-outline:gift|global-line:globe|globe-outline:globe|grid-outline:grid|happy-outline:happy' +
	'|hardware-chip-outline:hardware-chip|headphone-line:headset|headset-outline:headset|heart-line:heart|heart-outline:heart|help-circle-outline:help-circle' +
	'|history-line:time|home-3-line:home|home-outline:home|hotel-bed-line:bed|image-line:image|image-outline:image' +
	'|inbox-line:file-tray|information-circle-outline:information-circle|information-line:information-circle|key-2-line:key|key-outline:key|language-outline:language' +
	'|link-outline:link|links-line:link|list-check:list|list-outline:list|loader-line:reload|location-outline:location' +
	'|lock-closed-outline:lock-closed|lock-line:lock-closed|lock-open-outline:lock-open|magic-line:color-wand|mail-line:mail|mail-outline:mail' +
	'|map-pin-line:location|markdown-line:logo-markdown|medal-line:medal|medal-outline:medal|megaphone-line:megaphone|megaphone-outline:megaphone' +
	'|menu-line:menu|menu-outline:menu|mic-line:mic|mic-outline:mic|moon-line:moon|moon-outline:moon' +
	'|more-line:ellipsis-horizontal|move-outline:move|music-line:musical-notes|musical-notes-outline:musical-notes|notification-line:notifications|notifications-off-outline:notifications-off' +
	'|notifications-outline:notifications|open-outline:open|paper-plane-outline:paper-plane|partly-sunny:cloudy|pause-line:pause|pause-outline:pause' +
	'|people-outline:people|percent-line:percent|person-outline:person|phone-line:call|pie-chart-line:pie-chart|pie-chart-outline:pie-chart' +
	'|pin-outline:pin|play-line:play|play-outline:play|price-tag-3-line:pricetag|pricetag-outline:pricetag|push:upload' +
	'|push-outline:upload|qr-code-line:qr-code|qr-code-outline:qr-code|question-line:help-circle|radio-button-off:radio-off|radio-button-on:radio-on' +
	'|refresh-line:refresh|refresh-outline:refresh|reload-outline:reload|remove-circle-outline:remove-circle|remove-outline:remove|restaurant-line:restaurant' +
	'|restaurant-outline:restaurant|robot-line:hardware-chip|save-line:save|save-outline:save|scan-line:scan|scan-outline:scan' +
	'|search-line:search|search-outline:search|secure-payment-line:shield-checkmark|send-plane-line:paper-plane|settings-3-line:settings|settings-outline:settings' +
	'|share-line:share|share-outline:share|shield-checkmark-outline:shield-checkmark|shield-line:shield|shield-outline:shield|shopping-bag-line:bag' +
	'|skip-up-fill:skip-up|speedometer-outline:speedometer|star-line:star|star-outline:star|store-2-line:storefront|storefront-outline:storefront' +
	'|subtract-line:remove|sun-line:sunny|sunny-outline:sunny|swap-horizontal-outline:swap-horizontal|sync-outline:sync|table-line:grid' +
	'|team-line:people|text-outline:text|thumb-down-line:thumbs-down|thumb-up-line:thumbs-up|thumbs-down-outline:thumbs-down|thumbs-up-outline:thumbs-up' +
	'|ticket-outline:ticket|time-line:time|time-outline:time|translate-2:language|trash-outline:trash|trophy-line:trophy' +
	'|trophy-outline:trophy|truck-line:cube|upload-line:upload|user-3-fill:person-fill|user-line:person|video-line:videocam' +
	'|videocam-outline:videocam|vip-line:diamond|volume-high-outline:volume-high|volume-up-line:volume-high|wallet-3-line:wallet|wallet-outline:wallet' +
	'|warning-outline:warning|wechat-line:logo-wechat|wifi-line:wifi|wifi-outline:wifi|zoom-in-line:add-circle|zoom-out-line:remove-circle|'

/** 外部自定义图标字体注册表：family → (iconName → hexCode) */
const customFonts = new Map<string, Map<string, string>>()

/**
 * 注册自定义图标字体（如第三方 iconfont），注册后可用：
 * - <ms-icon font-family="iconfont" name="vip" />
 * - <ms-button icon="iconfont:vip">开通会员</ms-button>
 */
export function registerIconFont(family: string, glyphs: Record<string, string>): void {
	if (family.length == 0) {
		return
	}
	let bucket = customFonts.get(family)
	if (bucket == null) {
		bucket = new Map<string, string>()
		customFonts.set(family, bucket)
	}
	const keys = Object.keys(glyphs)
	for (let i = 0; i < keys.length; i++) {
		const k = keys[i]
		const v = glyphs[k]
		if (v != null && v.length > 0) {
			bucket.set(k, v)
		}
	}
}

/** 将十六进制码点（如 "e601"、"0xe601"、"\ue601"）或单字符转为可渲染字符 */
export function hexToIconChar(code: string): string {
	const raw = code.trim()
	if (raw.length == 0) {
		return ''
	}
	if (raw.length == 1) {
		return raw
	}
	let hex = raw
	if (hex.indexOf('\\u') == 0 || hex.indexOf('0x') == 0 || hex.indexOf('0X') == 0) {
		hex = hex.substring(2)
	} else if (hex.indexOf('&#x') == 0) {
		hex = hex.substring(3).replace(';', '')
	}
	const parsed = parseInt(hex, 16)
	if (isNaN(parsed) || parsed <= 0) {
		return raw
	}
	return String.fromCharCode(parsed)
}

/** 解析 "family:name" 前缀写法；无冒号时返回 fallbackFamily */
export function parseIconRef(name: string, fallbackFamily: string): string[] {
	if (isIconUrl(name)) {
		return [fallbackFamily, name]
	}
	const sep = name.indexOf(':')
	if (sep > 0 && sep < name.length - 1) {
		return [name.substring(0, sep), name.substring(sep + 1)]
	}
	return [fallbackFamily, name]
}

export function getCustomIconChar(family: string, name: string): string {
	const bucket = customFonts.get(family)
	if (bucket == null) {
		return ''
	}
	const code = bucket.get(name)
	if (code == null) {
		return ''
	}
	return hexToIconChar(code)
}

function lookup(table: string, key: string): string {
	if (key.length == 0 || key.indexOf('|') >= 0 || key.indexOf(':') >= 0) {
		return ''
	}
	const head = '|' + key + ':'
	const at = table.indexOf(head)
	if (at < 0) {
		return ''
	}
	const start = at + head.length
	return table.substring(start, table.indexOf('|', start))
}

/** 别名换成标准名；旧版 -outline 后缀自动回退到默认线性款 */
export function normalizeIconName(name: string): string {
	const current = lookup(ICON_ALIASES, name)
	if (current.length > 0) {
		return current
	}
	if (name.length > 8 && name.lastIndexOf('-outline') == name.length - 8) {
		const base = name.substring(0, name.length - 8)
		if (lookup(ICON_TABLE, base).length > 0) {
			return base
		}
		const aliased = lookup(ICON_ALIASES, base)
		if (aliased.length > 0) {
			return aliased
		}
	}
	return name
}

/** 图标名对应的四位十六进制码点；码表里没有这个名字时返回 null */
export function getIconHex(name: string): string | null {
	const hex = lookup(ICON_TABLE, normalizeIconName(name))
	return hex.length > 0 ? hex : null
}

/**
 * 图标名对应的字符；码表里没有这个名字时返回空串。
 * 码点都不超过 U+FFFF，一个 UTF-16 码元就能表示，各端统一用 String.fromCharCode。
 */
export function getIconChar(name: string): string {
	const hex = getIconHex(name)
	if (hex == null) {
		return ''
	}
	return String.fromCharCode(parseInt(hex, 16))
}

/** 码表里的全部图标名（不含别名），按字母顺序 */
export function getIconNames(): string[] {
	const out: string[] = []
	const parts = ICON_TABLE.split('|')
	for (let i = 0; i < parts.length; i++) {
		const colon = parts[i].indexOf(':')
		if (colon > 0) {
			out.push(parts[i].substring(0, colon))
		}
	}
	return out
}

export function isIconUrl(name: string): boolean {
	if (name.length == 0) {
		return false
	}
	return (
		name.indexOf('/') >= 0 ||
		name.indexOf('http:') == 0 ||
		name.indexOf('https:') == 0 ||
		name.indexOf('data:image') == 0
	)
}

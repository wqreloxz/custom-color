import UIKit
import PeerInfoCoverComponent

private func padded(_ view: UIView, _ insets: UIEdgeInsets) -> UIView {
    let wrapper = UIView()
    view.translatesAutoresizingMaskIntoConstraints = false
    wrapper.addSubview(view)
    NSLayoutConstraint.activate([
        view.topAnchor.constraint(equalTo: wrapper.topAnchor, constant: insets.top),
        view.bottomAnchor.constraint(equalTo: wrapper.bottomAnchor, constant: -insets.bottom),
        view.leadingAnchor.constraint(equalTo: wrapper.leadingAnchor, constant: insets.left),
        view.trailingAnchor.constraint(equalTo: wrapper.trailingAnchor, constant: -insets.right)
    ])
    return wrapper
}

private func stack(_ views: [UIView], axis: NSLayoutConstraint.Axis = .vertical, gap: CGFloat = 0) -> UIStackView {
    let view = UIStackView(arrangedSubviews: views); view.axis = axis; view.spacing = gap; return view
}

private final class Spectrum: UIControl {
    var hue: CGFloat = 0
    var saturation: CGFloat = 0
    var value: CGFloat = 0
    var picked: ((CGFloat, CGFloat) -> Void)?
    private let rainbow = CAGradientLayer()
    private let fade = CAGradientLayer()
    private let marker = UIView()

    override init(frame: CGRect) {
        super.init(frame: frame)
        clipsToBounds = true
        rainbow.startPoint = CGPoint(x: 0, y: 0.5); rainbow.endPoint = CGPoint(x: 1, y: 0.5)
        rainbow.colors = (0...6).map { UIColor(hue: CGFloat($0 % 6) / 6, saturation: 1, brightness: 1, alpha: 1).cgColor }
        fade.colors = [UIColor.white.withAlphaComponent(0).cgColor, UIColor(white: 0.99, alpha: 1).cgColor]
        layer.addSublayer(rainbow); layer.addSublayer(fade)
        marker.isUserInteractionEnabled = false
        marker.layer.cornerRadius = 13; marker.layer.borderWidth = 2; marker.layer.borderColor = UIColor.white.cgColor
        addSubview(marker)
        isAccessibilityElement = true; accessibilityLabel = "Color spectrum"; accessibilityTraits = [.adjustable]
        accessibilityHint = "Swipe up or down to change hue, or enter an exact HEX color below the tabs."
    }
    required init?(coder: NSCoder) { nil }
    override func layoutSubviews() {
        super.layoutSubviews()
        CATransaction.begin(); CATransaction.setDisableActions(true)
        rainbow.frame = bounds; fade.frame = bounds
        marker.bounds = CGRect(x: 0, y: 0, width: 26, height: 26)
        let x = value == 0 ? 0.92 : hue
        let y = value == 0 ? 1 : 1 - saturation
        marker.center = CGPoint(x: min(bounds.width - 13, max(13, x * bounds.width)),
                                y: min(bounds.height - 13, max(13, y * bounds.height)))
        marker.backgroundColor = value == 0 ? UIColor(white: 0.94, alpha: 1) : UIColor(hue: hue, saturation: saturation, brightness: value, alpha: 1)
        CATransaction.commit()
    }
    private func sample(_ touch: UITouch) {
        let p = touch.location(in: self)
        guard bounds.width > 0, bounds.height > 0 else { return }
        picked?(min(0.99999, max(0, p.x / bounds.width)), 1 - min(1, max(0, p.y / bounds.height)))
    }
    override func beginTracking(_ touch: UITouch, with event: UIEvent?) -> Bool { sample(touch); return true }
    override func continueTracking(_ touch: UITouch, with event: UIEvent?) -> Bool { sample(touch); return true }
    override func accessibilityIncrement() { picked?((hue + 0.05).truncatingRemainder(dividingBy: 1), max(0.25, saturation)) }
    override func accessibilityDecrement() { picked?((hue + 0.95).truncatingRemainder(dividingBy: 1), max(0.25, saturation)) }
}

private final class BrightnessTrack: UIView {
    private let gradient = CAGradientLayer()
    let slider = UISlider()
    func setTint(_ color: UIColor) { gradient.colors = [color.cgColor, UIColor.black.cgColor] }
    override init(frame: CGRect) {
        super.init(frame: frame)
        gradient.startPoint = CGPoint(x: 0, y: 0.5); gradient.endPoint = CGPoint(x: 1, y: 0.5)
        gradient.cornerRadius = 16; gradient.borderWidth = 0.5; gradient.borderColor = UIColor.black.withAlphaComponent(0.09).cgColor
        layer.addSublayer(gradient)
        slider.minimumTrackTintColor = .clear; slider.maximumTrackTintColor = .clear
        slider.minimumValue = 0; slider.maximumValue = 1; slider.accessibilityLabel = "Brightness"
        addSubview(slider)
    }
    required init?(coder: NSCoder) { nil }
    override func layoutSubviews() {
        super.layoutSubviews()
        CATransaction.begin(); CATransaction.setDisableActions(true); gradient.frame = bounds.insetBy(dx: 2, dy: 5); CATransaction.commit()
        slider.frame = bounds
    }
}

/// UIKit screen. Displayed by the adapter; independent of Telegram engine writes.
final class CustomProfileColorEditorController: UIViewController, UITextFieldDelegate {
    private static let palette: [(UInt32, UInt32?)] = [
        (0x0087FD,nil), (0x31B545,nil), (0xF5A341,nil), (0xE34856,nil), (0xA16CDE,nil), (0xE977A8,nil), (0x35B8B8,nil), (0x8192A6,nil),
        (0x53B0FE,0x3377C4), (0x58CF92,0x2E9353), (0xFFC17A,0xEA8640), (0xFA7C84,0xA43F7A),
        (0xBA8EFC,0x6E55DA), (0xFF98D4,0xB74C9A), (0x62CDDD,0x3A86B2), (0xA7ADC5,0x636B87)
    ]
    private let accountID: Int64
    private let permitsCustom: () -> Bool
    private let profileName: String
    private let profileStatus: String
    private let avatar: UIView
    private let avatarOwner: AnyObject // Keep the Telegram AvatarNode alive while UIKit hosts its view.
    private var draft: CustomProfileColorStyle
    private var hue: CGFloat = 0, saturation: CGFloat = 0, value: CGFloat = 0
    private var hexIsValid = true
    private let scroll = UIScrollView()
    private let header = UIView()
    private let backdrop = CAGradientLayer()
    private let pattern = (0..<12).map { _ in UIImageView() }
    private let tabs = UISegmentedControl(items: ["Backgrounds", "Custom"])
    private let presets = UIStackView()
    private let spectrum = Spectrum(frame: .zero)
    private let brightness = BrightnessTrack(frame: .zero)
    private let hex = UITextField()
    private let chip = UIView()
    private let errorLabel = UILabel()
    private let iconButton = UIButton(type: .system)
    private let currentIcon = UIImageView()
    private let apply = UIButton(type: .system)
    private let lock = UILabel()
    private let status = UILabel()
    private var displayedThumb: UInt32?
    private var customPanel: UIView?
    private var presetButtons: [UIButton] = []
    private var displayedGlyph: CustomProfileColorStyle.Glyph?
    private var presetIndex = 0
    private var customRGB: UInt32 = 0

    init(accountID: Int64, name: String, subtitle: String, avatar: UIView, avatarOwner: AnyObject, permitsCustom: @escaping () -> Bool) {
        self.accountID = accountID; self.profileName = name; self.profileStatus = subtitle
        self.avatar = avatar; self.avatarOwner = avatarOwner; self.permitsCustom = permitsCustom
        let stored = CustomProfileColorStyle.load(account: accountID)
        self.draft = stored ?? CustomProfileColorStyle(mode: permitsCustom() ? .custom : .backgrounds, rgb: permitsCustom() ? 0 : Self.palette[0].0)
        if self.draft.mode == .custom { self.customRGB = self.draft.rgb }
        if let stored, stored.mode == .backgrounds {
            self.presetIndex = Self.palette.firstIndex { $0.0 == stored.rgb && $0.1 == stored.secondRGB } ?? 0
        }
        super.init(nibName: nil, bundle: nil)
        modalPresentationStyle = .fullScreen
        overrideUserInterfaceStyle = .light
    }
    required init?(coder: NSCoder) { nil }
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(white: 0.94, alpha: 1)
        scroll.contentInsetAdjustmentBehavior = .never
        scroll.keyboardDismissMode = .interactive
        scroll.delaysContentTouches = false
        scroll.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(scroll)
        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: view.topAnchor), scroll.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: view.trailingAnchor), scroll.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor)
        ])

        backdrop.type = .radial; backdrop.startPoint = CGPoint(x: 0.5, y: 0.66); backdrop.endPoint = CGPoint(x: 1, y: 1)
        header.layer.insertSublayer(backdrop, at: 0)
        for mark in pattern { mark.contentMode = .scaleAspectFit; mark.isAccessibilityElement = false; header.addSubview(mark) }
        header.addSubview(avatar); avatar.clipsToBounds = true; avatar.layer.cornerRadius = 44
        avatar.layer.borderColor = UIColor.white.withAlphaComponent(0.23).cgColor; avatar.layer.borderWidth = 2.5
        avatar.translatesAutoresizingMaskIntoConstraints = false; avatar.isAccessibilityElement = false
        avatar.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        let name = UILabel(); name.text = profileName; name.textColor = .white; name.font = .systemFont(ofSize: 19, weight: .medium); name.textAlignment = .center
        name.adjustsFontForContentSizeCategory = true; name.adjustsFontSizeToFitWidth = true; name.minimumScaleFactor = 0.65
        status.text = profileStatus; status.font = .systemFont(ofSize: 13); status.textAlignment = .center; status.textColor = UIColor(white: 0.72, alpha: 1)
        let identity = stack([name, status], gap: 3); identity.translatesAutoresizingMaskIntoConstraints = false; header.addSubview(identity)
        let back = UIButton(type: .system); back.tintColor = .white; back.setImage(UIImage(systemName: "chevron.left"), for: .normal)
        back.accessibilityLabel = "Back"; back.addTarget(self, action: #selector(close), for: .touchUpInside)
        back.translatesAutoresizingMaskIntoConstraints = false; header.addSubview(back)
        NSLayoutConstraint.activate([
            avatar.centerXAnchor.constraint(equalTo: header.centerXAnchor),
            avatar.widthAnchor.constraint(equalToConstant: 88), avatar.heightAnchor.constraint(equalTo: avatar.widthAnchor),
            identity.topAnchor.constraint(equalTo: avatar.bottomAnchor, constant: 7), identity.leadingAnchor.constraint(equalTo: header.leadingAnchor, constant: 52),
            identity.trailingAnchor.constraint(equalTo: header.trailingAnchor, constant: -52), identity.bottomAnchor.constraint(equalTo: header.bottomAnchor, constant: -8),
            back.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 8), back.topAnchor.constraint(equalTo: avatar.topAnchor),
            back.widthAnchor.constraint(equalToConstant: 44), back.heightAnchor.constraint(equalToConstant: 44)
        ])
        // Tie height to safe-area insets rather than fixing the header in the scroll view.
        let headerTop = avatar.topAnchor.constraint(equalTo: header.topAnchor, constant: 60); headerTop.isActive = true
        self.headerTop = headerTop

        let tabsRow = UIView(); tabs.translatesAutoresizingMaskIntoConstraints = false; tabsRow.addSubview(tabs)
        NSLayoutConstraint.activate([
            tabs.centerXAnchor.constraint(equalTo: tabsRow.centerXAnchor), tabs.widthAnchor.constraint(equalToConstant: 248),
            tabs.topAnchor.constraint(equalTo: tabsRow.topAnchor, constant: 5), tabs.bottomAnchor.constraint(equalTo: tabsRow.bottomAnchor)
        ])
        tabs.addTarget(self, action: #selector(changeTab), for: .valueChanged)
        tabs.selectedSegmentIndex = draft.mode == .custom && permitsCustom() ? 1 : 0
        presets.axis = .vertical; presets.spacing = 8
        for row in 0..<2 {
            let items = Self.palette[(row * 8)..<(row * 8 + 8)].enumerated().map { pair -> UIButton in
                let (offset, colors) = pair
                let button = UIButton(type: .system); button.tag = row * 8 + offset
                button.accessibilityLabel = "Background \(button.tag + 1)"
                button.setImage(Self.swatch(colors.0, colors.1).withRenderingMode(.alwaysOriginal), for: .normal)
                button.addTarget(self, action: #selector(choosePreset(_:)), for: .touchUpInside)
                button.heightAnchor.constraint(equalToConstant: 38).isActive = true; presetButtons.append(button); return button
            }
            let line = stack(items, axis: .horizontal, gap: 2); line.distribution = .fillEqually; presets.addArrangedSubview(line)
        }
        let presetPanel = padded(presets, UIEdgeInsets(top: 12, left: 8, bottom: 12, right: 8))
        presetPanel.backgroundColor = .white; presetPanel.layer.cornerRadius = 25
        self.presetPanel = presetPanel

        chip.layer.cornerRadius = 15; chip.layer.borderWidth = 2; chip.layer.borderColor = UIColor.white.cgColor
        chip.widthAnchor.constraint(equalToConstant: 30).isActive = true; chip.heightAnchor.constraint(equalTo: chip.widthAnchor).isActive = true
        hex.borderStyle = .none; hex.backgroundColor = UIColor(white: 0.94, alpha: 1); hex.layer.cornerRadius = 15
        hex.textAlignment = .center; hex.font = .systemFont(ofSize: 16, weight: .medium); hex.accessibilityLabel = "HEX color"
        hex.autocapitalizationType = .allCharacters; hex.autocorrectionType = .no; hex.spellCheckingType = .no
        hex.returnKeyType = .done; hex.delegate = self; hex.widthAnchor.constraint(equalToConstant: 110).isActive = true
        hex.heightAnchor.constraint(equalToConstant: 31).isActive = true; hex.addTarget(self, action: #selector(editHEX), for: .editingChanged)
        errorLabel.text = "Use #RGB or #RRGGBB"; errorLabel.textColor = .systemRed; errorLabel.font = .systemFont(ofSize: 11)
        errorLabel.numberOfLines = 2; errorLabel.isHidden = true
        let hexRow = stack([chip, hex, errorLabel, UIView()], axis: .horizontal, gap: 8); hexRow.alignment = .center
        let top = padded(hexRow, UIEdgeInsets(top: 8, left: 12, bottom: 8, right: 10))
        spectrum.heightAnchor.constraint(equalToConstant: 168).isActive = true
        spectrum.picked = { [weak self] h, s in
            guard let self else { return }
            self.hue = h; self.saturation = s; if self.value == 0 { self.value = 1 }; self.updatePickedColor()
        }
        brightness.heightAnchor.constraint(equalToConstant: 42).isActive = true
        brightness.slider.addTarget(self, action: #selector(changeBrightness), for: .valueChanged)
        let picker = stack([top, spectrum, padded(brightness, UIEdgeInsets(top: 0, left: 28, bottom: 0, right: 28))]); picker.backgroundColor = .white
        picker.layer.cornerRadius = 25; picker.clipsToBounds = true; customPanel = picker
        lock.text = "Custom colors require Telegram Premium."; lock.font = .systemFont(ofSize: 14); lock.textAlignment = .center; lock.numberOfLines = 0
        let lockPanel = padded(lock, UIEdgeInsets(top: 20, left: 16, bottom: 20, right: 16)); lockPanel.backgroundColor = .white; lockPanel.layer.cornerRadius = 23
        self.lockPanel = lockPanel

        let emojiLabel = UILabel()
        emojiLabel.text = "Profile Emoji"; emojiLabel.textColor = .black
        emojiLabel.font = .preferredFont(forTextStyle: .subheadline)
        emojiLabel.adjustsFontForContentSizeCategory = true
        emojiLabel.numberOfLines = 0
        currentIcon.contentMode = .scaleAspectFit; currentIcon.tintColor = .black
        let emojiRow = stack([emojiLabel, currentIcon], axis: .horizontal, gap: 12)
        emojiRow.alignment = .center; emojiRow.isUserInteractionEnabled = false
        emojiRow.accessibilityElementsHidden = true
        emojiRow.translatesAutoresizingMaskIntoConstraints = false
        iconButton.backgroundColor = .white; iconButton.layer.cornerRadius = 22
        iconButton.accessibilityLabel = "Profile Emoji"
        iconButton.accessibilityHint = "Choose an emoji"
        iconButton.showsMenuAsPrimaryAction = true
        iconButton.addSubview(emojiRow)
        NSLayoutConstraint.activate([
            currentIcon.widthAnchor.constraint(equalToConstant: 22), currentIcon.heightAnchor.constraint(equalTo: currentIcon.widthAnchor),
            iconButton.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
            emojiRow.leadingAnchor.constraint(equalTo: iconButton.leadingAnchor, constant: 15),
            emojiRow.trailingAnchor.constraint(equalTo: iconButton.trailingAnchor, constant: -19),
            emojiRow.topAnchor.constraint(equalTo: iconButton.topAnchor, constant: 9),
            emojiRow.bottomAnchor.constraint(equalTo: iconButton.bottomAnchor, constant: -9)
        ])
        let disclaimer = UILabel(); disclaimer.text = "Only visible on this device. No collectible gifts required."; disclaimer.font = .preferredFont(forTextStyle: .footnote); disclaimer.textColor = .secondaryLabel; disclaimer.numberOfLines = 0
        apply.setTitle("Apply Color", for: .normal); apply.setTitleColor(.white, for: .normal); apply.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        apply.heightAnchor.constraint(equalToConstant: 48).isActive = true; apply.layer.cornerRadius = 24; apply.addTarget(self, action: #selector(applyColor), for: .touchUpInside)
        let reset = UIButton(type: .system); reset.setTitle("Remove Local Color", for: .normal); reset.heightAnchor.constraint(equalToConstant: 44).isActive = true
        reset.addTarget(self, action: #selector(resetColor), for: .touchUpInside)
        let footer = padded(stack([disclaimer, apply, reset], gap: 10), UIEdgeInsets(top: 6, left: 12, bottom: 10, right: 12))
        let content = padded(stack([tabsRow, presetPanel, picker, lockPanel, iconButton, footer], gap: 7), UIEdgeInsets(top: 0, left: 8, bottom: 12, right: 8))
        let body = stack([header, content]); body.translatesAutoresizingMaskIntoConstraints = false; scroll.addSubview(body)
        NSLayoutConstraint.activate([
            body.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor), body.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor),
            body.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor), body.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor),
            body.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor)
        ])
        importRGB(customRGB)
        changeTab()
    }

    private var headerTop: NSLayoutConstraint?
    private var presetPanel: UIView?
    private var lockPanel: UIView?

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        headerTop?.constant = max(50, view.safeAreaInsets.top + 2)
        scroll.contentInset.bottom = view.safeAreaInsets.bottom
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        headerTop?.constant = max(50, view.safeAreaInsets.top + 2)
        CATransaction.begin(); CATransaction.setDisableActions(true); backdrop.frame = header.bounds; CATransaction.commit()
        let marks: [(CGFloat,CGFloat,CGFloat)] = [(0.27,-53,12),(0.74,-53,12),(0.34,-34,13),(0.65,-34,13),(0.21,-16,16),(0.79,-16,16),(0.31,5,19),(0.69,5,19),(0.25,42,14),(0.75,42,14),(0.35,57,17),(0.65,57,17)]
        for (index, mark) in marks.enumerated() {
            pattern[index].frame = CGRect(x: header.bounds.width * mark.0 - mark.2 / 2, y: avatar.frame.midY + mark.1 - mark.2 / 2, width: mark.2, height: mark.2)
        }
    }

    private static func swatch(_ rgb: UInt32, _ second: UInt32?) -> UIImage {
        UIGraphicsImageRenderer(size: CGSize(width: 28, height: 28)).image { _ in
            CustomProfileColorStyle.uiColor(rgb).setFill(); UIBezierPath(ovalIn: CGRect(x: 0, y: 0, width: 28, height: 28)).fill()
            if let second {
                UIBezierPath(ovalIn: CGRect(x: 0, y: 0, width: 28, height: 28)).addClip()
                let half = UIBezierPath(); half.move(to: CGPoint(x: 0, y: 28)); half.addLine(to: CGPoint(x: 28, y: 0)); half.addLine(to: CGPoint(x: 28, y: 28)); half.close()
                CustomProfileColorStyle.uiColor(second).setFill(); half.fill()
            }
        }
    }

    private func importRGB(_ rgb: UInt32) {
        let color = CustomProfileColorStyle.uiColor(rgb)
        var h: CGFloat = 0, s: CGFloat = 0, v: CGFloat = 0, a: CGFloat = 0
        _ = color.getHue(&h, saturation: &s, brightness: &v, alpha: &a)
        if s > 0 { hue = h }
        if v > 0 { saturation = s }
        value = v; customRGB = rgb
    }

    @objc private func changeTab() {
        let custom = tabs.selectedSegmentIndex == 1
        let permitted = permitsCustom()
        customPanel?.isHidden = !custom || !permitted
        lockPanel?.isHidden = !custom || permitted
        presetPanel?.isHidden = custom
        draft.mode = custom ? .custom : .backgrounds
        if custom { draft.rgb = customRGB; draft.secondRGB = nil }
        else { let entry = Self.palette[presetIndex]; draft.rgb = entry.0; draft.secondRGB = entry.1 }
        if !custom { hex.resignFirstResponder() }
        redraw(replaceText: hexIsValid)
    }
    @objc private func choosePreset(_ button: UIButton) { presetIndex = button.tag; changeTab() }
    @objc private func changeBrightness() { value = CGFloat(1 - brightness.slider.value); updatePickedColor() }
    private func updatePickedColor() {
        customRGB = CustomProfileColorStyle.rgb(UIColor(hue: hue, saturation: saturation, brightness: value, alpha: 1))
        draft.rgb = customRGB; hexIsValid = true; redraw(replaceText: true)
    }
    @objc private func editHEX() {
        if let rgb = CustomProfileColorStyle.parseHEX(hex.text ?? "") { importRGB(rgb); draft.rgb = rgb; hexIsValid = true }
        else { hexIsValid = false }
        redraw(replaceText: false)
    }
    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        guard hexIsValid else { return false }; redraw(replaceText: true); textField.resignFirstResponder(); return true
    }
    func textFieldDidEndEditing(_ textField: UITextField) { if hexIsValid { redraw(replaceText: true) } }

    private func redraw(replaceText: Bool) {
        if replaceText { hex.text = CustomProfileColorStyle.formatHEX(customRGB) }
        errorLabel.isHidden = hexIsValid
        let shown = draft.mode == .custom && !permitsCustom() ? Self.palette[presetIndex].0 : draft.rgb
        let start = CustomProfileColorStyle.coverColor(shown)
        let end = draft.secondRGB.map { CustomProfileColorStyle.coverColor($0) } ?? start.withAlphaComponent(1)
        CATransaction.begin(); CATransaction.setDisableActions(true)
        backdrop.colors = [start.cgColor, UIColor.black.cgColor]
        if draft.secondRGB != nil { backdrop.colors = [start.cgColor, end.cgColor] }
        CATransaction.commit()
        if displayedGlyph != draft.glyph {
            displayedGlyph = draft.glyph
            let image = draft.glyph.image()
            for mark in pattern {
                mark.image = image?.withRenderingMode(.alwaysTemplate)
                mark.tintColor = UIColor.white.withAlphaComponent(0.13)
            }
            currentIcon.image = image ?? UIImage(systemName: "minus")
            iconButton.accessibilityValue = draft.glyph.title
            let actions = CustomProfileColorStyle.Glyph.allCases.map { glyph in
                UIAction(title: glyph.emoji.map { "\($0)  \(glyph.title)" } ?? glyph.title,
                         image: glyph == .apple ? glyph.image() : glyph == .none ? UIImage(systemName: "minus") : nil,
                         state: glyph == draft.glyph ? .on : .off) { [weak self] _ in
                    guard let self else { return }
                    self.draft.glyph = glyph
                    self.redraw(replaceText: false)
                }
            }
            iconButton.menu = UIMenu(title: "Choose an emoji", options: .singleSelection, children: actions)
        }
        chip.backgroundColor = CustomProfileColorStyle.uiColor(customRGB)
        spectrum.hue = hue; spectrum.saturation = saturation; spectrum.value = value
        spectrum.accessibilityValue = CustomProfileColorStyle.formatHEX(customRGB); spectrum.setNeedsLayout()
        brightness.slider.value = Float(1 - value)
        brightness.slider.accessibilityValue = "\(Int((value * 100).rounded()))%"
        brightness.setTint(UIColor(hue: hue, saturation: saturation, brightness: 1, alpha: 1))
        if displayedThumb != customRGB {
            displayedThumb = customRGB
            let thumb = UIGraphicsImageRenderer(size: CGSize(width: 25, height: 25)).image { _ in
                UIColor.white.setFill(); UIBezierPath(ovalIn: CGRect(x: 0, y: 0, width: 25, height: 25)).fill()
                CustomProfileColorStyle.uiColor(customRGB).setFill(); UIBezierPath(ovalIn: CGRect(x: 2.5, y: 2.5, width: 20, height: 20)).fill()
            }
            brightness.slider.setThumbImage(thumb, for: .normal)
            brightness.slider.setThumbImage(thumb, for: .highlighted)
        }
        for (index, button) in presetButtons.enumerated() {
            button.layer.cornerRadius = 19; button.layer.borderWidth = index == presetIndex ? 1 : 0
            button.layer.borderColor = UIColor.label.cgColor
            button.accessibilityTraits = index == presetIndex ? [.button, .selected] : .button
        }
        apply.isEnabled = draft.mode == .backgrounds || (permitsCustom() && hexIsValid)
        apply.backgroundColor = apply.isEnabled ? .systemBlue : .systemGray
    }

    @objc private func close() { dismiss(animated: true) }
    @objc private func applyColor() {
        guard draft.mode == .backgrounds || (permitsCustom() && hexIsValid) else { changeTab(); return }
        CustomProfileColorStyle.save(draft, account: accountID); close()
    }
    @objc private func resetColor() {
        CustomProfileColorStyle.save(nil, account: accountID); close()
    }
}

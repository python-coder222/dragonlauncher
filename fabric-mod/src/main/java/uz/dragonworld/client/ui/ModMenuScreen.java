package uz.dragonworld.client.ui;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;
import uz.dragonworld.client.DragonWorldClient;

/**
 * Custom DragonWorld Violet Glassmorphism Mod Menu
 * Opened in-game by pressing RIGHT SHIFT.
 */
public class ModMenuScreen extends Screen {
    private static final int PANEL_W = 360;
    private static final int PANEL_H = 278;

    private int panelX;
    private int panelY;

    public ModMenuScreen() {
        super(Text.literal("DragonWorld Client"));
    }

    @Override
    protected void init() {
        this.panelX = (this.width - PANEL_W) / 2;
        this.panelY = (this.height - PANEL_H) / 2;

        int leftX = panelX + 22;
        int rightX = panelX + 188;
        int btnW = 150;
        int btnH = 26;
        int startY = panelY + 66;
        int gapY = 38;

        this.addDrawableChild(ButtonWidget.builder(
                toggleText("FPS Counter", DragonWorldClient.showFps),
                btn -> {
                    DragonWorldClient.showFps = !DragonWorldClient.showFps;
                    btn.setMessage(toggleText("FPS Counter", DragonWorldClient.showFps));
                    DragonWorldClient.saveConfig();
                }
        ).dimensions(leftX, startY, btnW, btnH).build());

        this.addDrawableChild(ButtonWidget.builder(
                toggleText("Keystrokes", DragonWorldClient.showKeystrokes),
                btn -> {
                    DragonWorldClient.showKeystrokes = !DragonWorldClient.showKeystrokes;
                    btn.setMessage(toggleText("Keystrokes", DragonWorldClient.showKeystrokes));
                    DragonWorldClient.saveConfig();
                }
        ).dimensions(rightX, startY, btnW, btnH).build());

        this.addDrawableChild(ButtonWidget.builder(
                toggleText("CPS Counter", DragonWorldClient.showCps),
                btn -> {
                    DragonWorldClient.showCps = !DragonWorldClient.showCps;
                    btn.setMessage(toggleText("CPS Counter", DragonWorldClient.showCps));
                    DragonWorldClient.saveConfig();
                }
        ).dimensions(leftX, startY + gapY, btnW, btnH).build());

        this.addDrawableChild(ButtonWidget.builder(
                toggleText("Ping Display", DragonWorldClient.showPing),
                btn -> {
                    DragonWorldClient.showPing = !DragonWorldClient.showPing;
                    btn.setMessage(toggleText("Ping Display", DragonWorldClient.showPing));
                    DragonWorldClient.saveConfig();
                }
        ).dimensions(rightX, startY + gapY, btnW, btnH).build());

        this.addDrawableChild(ButtonWidget.builder(
                toggleText("Coordinates", DragonWorldClient.showCoords),
                btn -> {
                    DragonWorldClient.showCoords = !DragonWorldClient.showCoords;
                    btn.setMessage(toggleText("Coordinates", DragonWorldClient.showCoords));
                    DragonWorldClient.saveConfig();
                }
        ).dimensions(leftX, startY + gapY * 2, btnW, btnH).build());

        // Done / Close button
        this.addDrawableChild(ButtonWidget.builder(
                Text.literal("§dSaqlash va yopish"),
                btn -> this.close()
        ).dimensions(panelX + 100, panelY + PANEL_H - 42, 160, 26).build());
    }

    private Text toggleText(String name, boolean enabled) {
        return Text.literal((enabled ? "§a● §f" : "§7○ §8") + name);
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        // Dark violet translucent backdrop
        ctx.fillGradient(0, 0, this.width, this.height, 0xA806050C, 0xC8140A26);

        // Glassmorphism Panel
        ctx.fill(panelX, panelY, panelX + PANEL_W, panelY + PANEL_H, 0xDC0E0B1D);
        // Subtle top violet accent gradient bar
        ctx.fillGradient(panelX, panelY, panelX + PANEL_W, panelY + 3, 0xFF8B5CF6, 0xFFE879F9);
        // Outer crystal border
        ctx.drawBorder(panelX, panelY, PANEL_W, PANEL_H, 0x88A78BFA);

        // Header Title
        ctx.drawCenteredTextWithShadow(
                this.textRenderer,
                "§d§lDragon§5§lWorld §fClient  §7•  HUD Mod Menu",
                this.width / 2,
                panelY + 18,
                0xFFFFFFFF
        );
        ctx.drawCenteredTextWithShadow(
                this.textRenderer,
                "§7Sozlamalar avtomatik saqlanadi • §dRight Shift §7yoki §dESC",
                this.width / 2,
                panelY + 34,
                0xFFA78BFA
        );

        // Divider line
        ctx.fill(panelX + 20, panelY + 50, panelX + PANEL_W - 20, panelY + 51, 0x33C4B5FD);

        // Footer hint about optimization mods
        ctx.drawCenteredTextWithShadow(
                this.textRenderer,
                "§7Optimizatsiya: §bSodium §8• §bLithium §8• §bFerriteCore §8• §bEntity Culling",
                this.width / 2,
                panelY + PANEL_H - 64,
                0xFF94A3B8
        );

        super.render(ctx, mouseX, mouseY, delta);
    }

    @Override
    public boolean shouldPause() {
        return false;
    }
}

package uz.dragonworld.client.ui;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.text.Text;
import uz.dragonworld.client.hud.HudOverlay;

/** HUD elementlarini sichqoncha bilan sudrab joylash. */
public class HudEditScreen extends Screen {
    private final Screen parent;
    private int drag = -1, dx, dy;

    public HudEditScreen(Screen parent) {
        super(Text.literal("HUD"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        addDrawableChild(new DWButton(width / 2 - 105, height - 34, 100, 22, "Standart", false, () -> {
            int[] ys = {6, 23, 40, 57, 78};
            for (int i = 0; i < ys.length; i++) {
                HudOverlay.POS[i][0] = 6;
                HudOverlay.POS[i][1] = ys[i];
            }
        }));
        addDrawableChild(new DWButton(width / 2 + 5, height - 34, 100, 22, "Saqlash", true, this::close));
    }

    @Override
    public boolean mouseClicked(double mx, double my, int button) {
        for (int i = 0; i < HudOverlay.POS.length; i++) {
            int x = HudOverlay.POS[i][0], y = HudOverlay.POS[i][1];
            if (button == 0 && mx >= x && mx < x + HudOverlay.SIZE[i][0] && my >= y && my < y + HudOverlay.SIZE[i][1]) {
                drag = i;
                dx = (int) mx - x;
                dy = (int) my - y;
                return true;
            }
        }
        return super.mouseClicked(mx, my, button);
    }

    @Override
    public boolean mouseDragged(double mx, double my, int button, double deltaX, double deltaY) {
        if (drag < 0) return super.mouseDragged(mx, my, button, deltaX, deltaY);
        HudOverlay.POS[drag][0] = Math.max(0, Math.min((int) mx - dx, width - HudOverlay.SIZE[drag][0]));
        HudOverlay.POS[drag][1] = Math.max(0, Math.min((int) my - dy, height - HudOverlay.SIZE[drag][1]));
        return true;
    }

    @Override
    public boolean mouseReleased(double mx, double my, int button) {
        drag = -1;
        return super.mouseReleased(mx, my, button);
    }

    @Override
    public void renderBackground(DrawContext ctx, int mouseX, int mouseY, float delta) {
        ctx.fill(0, 0, width, height, 0x66000000);
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        HudOverlay.draw(ctx, client);
        ctx.drawCenteredTextWithShadow(textRenderer, "Elementlarni sudrab joylang", width / 2, height / 2, 0xFFFFFFFF);
    }

    @Override
    public void close() {
        HudOverlay.saveLayout();
        client.setScreen(parent);
    }

    @Override
    public boolean shouldPause() {
        return false;
    }
}

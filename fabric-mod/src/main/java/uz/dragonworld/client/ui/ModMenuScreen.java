package uz.dragonworld.client.ui;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.narration.NarrationMessageBuilder;
import net.minecraft.client.gui.widget.PressableWidget;
import net.minecraft.text.Text;
import uz.dragonworld.client.DragonWorldClient;

import java.util.function.BooleanSupplier;

/** DragonWorld mod menyusi (Right Shift). */
public class ModMenuScreen extends Screen {
    private static final int W = 340;
    private static final int H = 220;
    private int px;
    private int py;

    public ModMenuScreen() {
        super(Text.literal("DragonWorld Client"));
    }

    @Override
    protected void init() {
        px = (width - W) / 2;
        py = (height - H) / 2;
        int l = px + 16, r = px + 174, y = py + 46;

        addDrawableChild(new Card(l, y, "FPS", () -> DragonWorldClient.showFps,
                () -> DragonWorldClient.showFps = !DragonWorldClient.showFps));
        addDrawableChild(new Card(r, y, "Tugmalar", () -> DragonWorldClient.showKeystrokes,
                () -> DragonWorldClient.showKeystrokes = !DragonWorldClient.showKeystrokes));
        addDrawableChild(new Card(l, y + 36, "CPS", () -> DragonWorldClient.showCps,
                () -> DragonWorldClient.showCps = !DragonWorldClient.showCps));
        addDrawableChild(new Card(r, y + 36, "Ping", () -> DragonWorldClient.showPing,
                () -> DragonWorldClient.showPing = !DragonWorldClient.showPing));
        addDrawableChild(new Card(l, y + 72, "Koordinatalar", () -> DragonWorldClient.showCoords,
                () -> DragonWorldClient.showCoords = !DragonWorldClient.showCoords));

        addDrawableChild(new Card(r, y + 72, "HUD joylash", null,
                () -> client.setScreen(new HudEditScreen(this))));

        addDrawableChild(new Card(px + 6, py + H - 38, "O'rnatilgan modlar", null,
                () -> client.setScreen(new ModsScreen(this))));
        addDrawableChild(new Card(px + 174, py + H - 38, "Saqlash va yopish", null, this::close));
    }

    private static void rounded(DrawContext ctx, int x, int y, int w, int h, int color) {
        int[] inset = {5, 3, 2, 1, 1};
        int n = inset.length;
        for (int i = 0; i < n; i++) {
            ctx.fill(x + inset[i], y + i, x + w - inset[i], y + i + 1, color);
            ctx.fill(x + inset[i], y + h - 1 - i, x + w - inset[i], y + h - i, color);
        }
        ctx.fill(x, y + n, x + w, y + h - n, color);
    }

    // Panel fon bilan birga chiziladi, shuning uchun xiralashmaydi
    @Override
    public void renderBackground(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.renderBackground(ctx, mouseX, mouseY, delta);
        rounded(ctx, px - 1, py - 1, W + 2, H + 2, 0xFF5B3FA8);
        rounded(ctx, px, py, W, H, 0xF5100C1F);
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        ctx.drawCenteredTextWithShadow(textRenderer, "§d§lDragon§5§lWorld §fClient",
                width / 2, py + 14, 0xFFFFFFFF);
        ctx.drawCenteredTextWithShadow(textRenderer, "§7Right Shift yoki ESC",
                width / 2, py + 28, 0xFFFFFFFF);
    }

    @Override
    public boolean shouldPause() {
        return false;
    }

    private class Card extends PressableWidget {
        private final BooleanSupplier state; // null bo'lsa oddiy tugma
        private final Runnable action;

        Card(int x, int y, String label, BooleanSupplier state, Runnable action) {
            super(x, y, state == null && label.length() > 12 ? 160 : 150, 30, Text.literal(label));
            this.state = state;
            this.action = action;
        }

        @Override
        public void onPress() {
            action.run();
            if (state != null) DragonWorldClient.saveConfig();
        }

        @Override
        protected void renderWidget(DrawContext ctx, int mouseX, int mouseY, float delta) {
            int x = getX(), y = getY();
            boolean hot = isSelected();
            boolean on = state != null && state.getAsBoolean();
            rounded(ctx, x, y, width, height, hot ? 0xFFE879F9 : 0xFF3A2D63);
            rounded(ctx, x + 1, y + 1, width - 2, height - 2,
                    state == null ? 0xFF7C3AED : hot ? 0xFF2A2148 : 0xFF1B1533);

            if (state == null) {
                ctx.drawCenteredTextWithShadow(textRenderer, getMessage(),
                        x + width / 2, y + 11, 0xFFFFFFFF);
                return;
            }
            ctx.drawTextWithShadow(textRenderer, getMessage(), x + 12, y + 11,
                    on ? 0xFFFFFFFF : 0xFF8B86A3);
            int sx = x + width - 36;
            rounded(ctx, sx, y + 9, 24, 12, on ? 0xFF8B5CF6 : 0xFF4B4763);
            rounded(ctx, on ? sx + 13 : sx + 1, y + 10, 10, 10, 0xFFFFFFFF);
        }

        @Override
        protected void appendClickableNarrations(NarrationMessageBuilder builder) {
            appendDefaultNarrations(builder);
        }
    }
}

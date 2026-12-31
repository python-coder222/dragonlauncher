package uz.dragonworld.client.ui;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.text.Text;

/** Umumiy uslub: yumaloq tugmalar, animatsiya, fon. */
public final class DWStyle {
    /** Sichqoncha ustiga kelganda silliq o'zgaradigan qiymat (0..1). */
    public static final class Hover {
        private float v;
        private long last = System.currentTimeMillis();

        public float update(boolean hot) {
            long now = System.currentTimeMillis();
            float step = Math.min(1f, (now - last) / 90f);
            last = now;
            v += ((hot ? 1f : 0f) - v) * step;
            return v;
        }
    }

    public static int mix(int a, int b, float t) {
        int out = 0;
        for (int s = 0; s < 32; s += 8) {
            int x = (a >>> s) & 255, y = (b >>> s) & 255;
            out |= Math.round(x + (y - x) * t) << s;
        }
        return out;
    }

    public static void rounded(DrawContext ctx, int x, int y, int w, int h, int color) {
        int[] inset = {5, 3, 2, 1, 1};
        int n = Math.min(inset.length, h / 2);
        for (int i = 0; i < n; i++) {
            int in = inset[i];
            ctx.fill(x + in, y + i, x + w - in, y + i + 1, color);
            ctx.fill(x + in, y + h - 1 - i, x + w - in, y + h - i, color);
        }
        ctx.fill(x, y + n, x + w, y + h - n, color);
    }

    public static void button(DrawContext ctx, int x, int y, int w, int h, Text text,
                              float t, boolean primary, boolean active) {
        int grow = Math.round(2 * t);
        int border = mix(primary ? 0xFFA78BFA : 0xFF4C3B7A, 0xFFE879F9, t);
        int fill = primary ? mix(0xF07C3AED, 0xFF9F5CFF, t) : mix(0xD8140F26, 0xF02E2152, t);
        rounded(ctx, x - grow, y, w + grow * 2, h, active ? border : 0xFF2C2740);
        rounded(ctx, x - grow + 1, y + 1, w + grow * 2 - 2, h - 2, active ? fill : 0xC00C0A16);
        ctx.enableScissor(x + 3, y, x + w - 3, y + h);
        ctx.drawCenteredTextWithShadow(MinecraftClient.getInstance().textRenderer, text,
                x + w / 2, y + (h - 8) / 2, active ? 0xFFFFFFFF : 0xFF77728C);
        ctx.disableScissor();
    }

    /** Rasmli fon va yuqoriga uchadigan zarrachalar. */
    public static void background(DrawContext ctx, int width, int height) {
        int w = Math.max(width, Math.round(height * 1.7778f));
        int h = Math.max(height, Math.round(width / 1.7778f));
        Compat.image(ctx, Compat.id("textures/gui/title_bg.png"), (width - w) / 2, (height - h) / 2, w, h);
        ctx.fillGradient(0, 0, width, height, 0x7006050C, 0xD0140A26);
        double time = System.currentTimeMillis() / 1000.0;
        for (int i = 0; i < 45; i++) {
            int x = (int) (((i * 97) % Math.max(1, width)) + Math.sin(time + i) * 8);
            int y = height - (int) ((time * (8 + i % 7 * 3) + i * 53) % Math.max(1, height));
            int size = 1 + i % 2;
            ctx.fill(x, y, x + size, y + size, i % 3 == 0 ? 0xB0E879F9 : 0x808B5CF6);
        }
    }
}

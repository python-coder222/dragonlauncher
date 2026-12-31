package uz.dragonworld.client.hud;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import org.lwjgl.glfw.GLFW;
import uz.dragonworld.client.DragonWorldClient;

import java.util.ArrayDeque;
import java.util.Deque;

public final class HudOverlay {
    private static final Deque<Long> LEFT_CLICKS = new ArrayDeque<>();
    private static final Deque<Long> RIGHT_CLICKS = new ArrayDeque<>();
    private static boolean prevLeft = false;
    private static boolean prevRight = false;

    private HudOverlay() {}

    public static void tickMouse(MinecraftClient mc) {
        long handle = mc.getWindow().getHandle();
        long now = System.currentTimeMillis();

        boolean left = GLFW.glfwGetMouseButton(handle, GLFW.GLFW_MOUSE_BUTTON_LEFT) == GLFW.GLFW_PRESS;
        boolean right = GLFW.glfwGetMouseButton(handle, GLFW.GLFW_MOUSE_BUTTON_RIGHT) == GLFW.GLFW_PRESS;

        if (mc.currentScreen == null) {
            if (left && !prevLeft) LEFT_CLICKS.addLast(now);
            if (right && !prevRight) RIGHT_CLICKS.addLast(now);
        }
        prevLeft = left;
        prevRight = right;

        prune(LEFT_CLICKS, now);
        prune(RIGHT_CLICKS, now);
    }

    private static void prune(Deque<Long> q, long now) {
        while (!q.isEmpty() && now - q.peekFirst() > 1000L) {
            q.removeFirst();
        }
    }

    public static int getLeftCps() {
        prune(LEFT_CLICKS, System.currentTimeMillis());
        return LEFT_CLICKS.size();
    }

    public static int getRightCps() {
        prune(RIGHT_CLICKS, System.currentTimeMillis());
        return RIGHT_CLICKS.size();
    }

    public static void render(DrawContext ctx) {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.options.hudHidden || mc.player == null) return;

        int y = 6;
        if (DragonWorldClient.showFps) {
            drawPill(ctx, mc, "FPS  " + mc.getCurrentFps(), 6, y, 0xFFC4B5FD);
            y += 17;
        }
        if (DragonWorldClient.showCoords) {
            String coords = String.format("XYZ  %d / %d / %d",
                    mc.player.getBlockX(), mc.player.getBlockY(), mc.player.getBlockZ());
            drawPill(ctx, mc, coords, 6, y, 0xFFF3F0FF);
            y += 17;
        }
        if (DragonWorldClient.showPing && mc.getNetworkHandler() != null) {
            var entry = mc.getNetworkHandler().getPlayerListEntry(mc.player.getUuid());
            int ping = entry != null ? entry.getLatency() : 0;
            drawPill(ctx, mc, "PING  " + ping + " ms", 6, y, 0xFF4ADE80);
            y += 17;
        }
        if (DragonWorldClient.showCps) {
            drawPill(ctx, mc, "CPS  " + getLeftCps() + " | " + getRightCps(), 6, y, 0xFFE879F9);
            y += 17;
        }
        if (DragonWorldClient.showKeystrokes) {
            int baseX = 6;
            int baseY = y + 4;
            drawKey(ctx, mc, "W", baseX + 22, baseY, mc.options.forwardKey.isPressed(), 20, 18);
            drawKey(ctx, mc, "A", baseX, baseY + 20, mc.options.leftKey.isPressed(), 20, 18);
            drawKey(ctx, mc, "S", baseX + 22, baseY + 20, mc.options.backKey.isPressed(), 20, 18);
            drawKey(ctx, mc, "D", baseX + 44, baseY + 20, mc.options.rightKey.isPressed(), 20, 18);
            drawKey(ctx, mc, "SPACE", baseX, baseY + 40, mc.options.jumpKey.isPressed(), 64, 14);
        }
    }

    private static void drawPill(DrawContext ctx, MinecraftClient mc, String text, int x, int y, int color) {
        int w = mc.textRenderer.getWidth(text) + 12;
        // Violet-tinted obsidian glass pill
        ctx.fill(x, y, x + w, y + 14, 0xAA0C091A);
        ctx.fill(x, y, x + 2, y + 14, 0xFF8B5CF6);
        ctx.drawTextWithShadow(mc.textRenderer, text, x + 6, y + 3, color);
    }

    private static void drawKey(DrawContext ctx, MinecraftClient mc, String label, int x, int y, boolean pressed, int w, int h) {
        int bg = pressed ? 0xCC8B5CF6 : 0xAA0C091A;
        int border = pressed ? 0xFFE879F9 : 0x558B5CF6;
        int fg = pressed ? 0xFFFFFFFF : 0xFFE2D9F3;
        ctx.fill(x, y, x + w, y + h, bg);
        ctx.drawBorder(x, y, w, h, border);
        int tx = x + (w - mc.textRenderer.getWidth(label)) / 2;
        int ty = y + (h - 8) / 2;
        ctx.drawTextWithShadow(mc.textRenderer, label, tx, ty, fg);
    }
}

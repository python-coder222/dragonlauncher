package uz.dragonworld.client.hud;

import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import org.lwjgl.glfw.GLFW;
import uz.dragonworld.client.DragonWorldClient;
import uz.dragonworld.client.ui.DWStyle;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.Deque;

public final class HudOverlay {
    private static final Deque<Long> LEFT_CLICKS = new ArrayDeque<>();
    private static final Deque<Long> RIGHT_CLICKS = new ArrayDeque<>();
    private static boolean prevLeft = false;
    private static boolean prevRight = false;

    private HudOverlay() {}

    private static boolean loaded;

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

    /** Har bir element joyi: FPS, XYZ, PING, CPS, tugmalar. */
    public static final int[][] POS = {{6, 6}, {6, 23}, {6, 40}, {6, 57}, {6, 78}};
    public static final int[][] SIZE = {{60, 14}, {110, 14}, {70, 14}, {60, 14}, {64, 54}};

    private static Path file() {
        return FabricLoader.getInstance().getConfigDir().resolve("dragonworld-hud.txt");
    }

    public static void loadLayout() {
        try {
            var lines = Files.readAllLines(file());
            for (int i = 0; i < POS.length && i < lines.size(); i++) {
                String[] p = lines.get(i).split(",");
                POS[i][0] = Integer.parseInt(p[0]);
                POS[i][1] = Integer.parseInt(p[1]);
            }
        } catch (Exception ignored) {
            // fayl yo'q yoki buzilgan: standart joylashuv
        }
    }

    public static void saveLayout() {
        StringBuilder out = new StringBuilder();
        for (int[] p : POS) out.append(p[0]).append(',').append(p[1]).append('\n');
        try {
            Files.writeString(file(), out);
        } catch (Exception ignored) {
        }
    }

    public static void render(DrawContext ctx) {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.options.hudHidden || mc.player == null) return;
        draw(ctx, mc);
    }

    public static void draw(DrawContext ctx, MinecraftClient mc) {
        if (!loaded) {
            loadLayout();
            loaded = true;
        }
        var p = mc.player;
        if (DragonWorldClient.showFps) pill(ctx, mc, 0, "FPS  " + mc.getCurrentFps(), 0xFFC4B5FD);
        if (DragonWorldClient.showCoords) {
            pill(ctx, mc, 1, p == null ? "XYZ  0 / 64 / 0"
                    : "XYZ  " + p.getBlockX() + " / " + p.getBlockY() + " / " + p.getBlockZ(), 0xFFF3F0FF);
        }
        if (DragonWorldClient.showPing) {
            var entry = p == null || mc.getNetworkHandler() == null ? null
                    : mc.getNetworkHandler().getPlayerListEntry(p.getUuid());
            pill(ctx, mc, 2, "PING  " + (entry != null ? entry.getLatency() : 0) + " ms", 0xFF4ADE80);
        }
        if (DragonWorldClient.showCps) pill(ctx, mc, 3, "CPS  " + getLeftCps() + " | " + getRightCps(), 0xFFE879F9);
        if (DragonWorldClient.showKeystrokes) {
            int x = x(ctx, 4), y = y(ctx, 4);
            drawKey(ctx, mc, "W", x + 22, y, mc.options.forwardKey.isPressed(), 20, 18);
            drawKey(ctx, mc, "A", x, y + 20, mc.options.leftKey.isPressed(), 20, 18);
            drawKey(ctx, mc, "S", x + 22, y + 20, mc.options.backKey.isPressed(), 20, 18);
            drawKey(ctx, mc, "D", x + 44, y + 20, mc.options.rightKey.isPressed(), 20, 18);
            drawKey(ctx, mc, "SPACE", x, y + 40, mc.options.jumpKey.isPressed(), 64, 14);
        }
    }

    public static int x(DrawContext ctx, int i) {
        return Math.max(0, Math.min(POS[i][0], ctx.getScaledWindowWidth() - SIZE[i][0]));
    }

    public static int y(DrawContext ctx, int i) {
        return Math.max(0, Math.min(POS[i][1], ctx.getScaledWindowHeight() - SIZE[i][1]));
    }

    private static void pill(DrawContext ctx, MinecraftClient mc, int i, String text, int color) {
        SIZE[i][0] = mc.textRenderer.getWidth(text) + 14;
        int x = x(ctx, i), y = y(ctx, i);
        DWStyle.rounded(ctx, x, y, SIZE[i][0], 14, 0xBB120D24);
        ctx.drawTextWithShadow(mc.textRenderer, text, x + 7, y + 3, color);
    }

    private static void drawKey(DrawContext ctx, MinecraftClient mc, String label, int x, int y, boolean pressed, int w, int h) {
        int bg = pressed ? 0xCC8B5CF6 : 0xAA0C091A;
        int border = pressed ? 0xFFE879F9 : 0x558B5CF6;
        int fg = pressed ? 0xFFFFFFFF : 0xFFE2D9F3;
        DWStyle.rounded(ctx, x, y, w, h, border);
        DWStyle.rounded(ctx, x + 1, y + 1, w - 2, h - 2, bg);
        int tx = x + (w - mc.textRenderer.getWidth(label)) / 2;
        int ty = y + (h - 8) / 2;
        ctx.drawTextWithShadow(mc.textRenderer, label, tx, ty, fg);
    }
}

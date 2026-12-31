package uz.dragonworld.client.ui;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.multiplayer.ConnectScreen;
import net.minecraft.client.network.ServerAddress;
import net.minecraft.client.network.ServerInfo;
import net.minecraft.util.Identifier;

/** Minecraft 1.20.6 guruhi uchun farq qiladigan chaqiruvlar. */
final class Compat {
    static Identifier id(String path) {
        return new Identifier("dragonworld_client", path);
    }

    static void image(DrawContext ctx, Identifier id, int x, int y, int w, int h) {
        ctx.drawTexture(id, x, y, 0, 0, w, h, w, h);
    }

    static void connect(Screen parent, MinecraftClient client, String ip) {
        ServerInfo info = new ServerInfo("DragonWorld", ip, ServerInfo.ServerType.OTHER);
        ConnectScreen.connect(parent, client, ServerAddress.parse(ip), info, false, null);
    }
}

package uz.dragonworld.client.ui;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.multiplayer.MultiplayerScreen;
import net.minecraft.client.gui.screen.option.OptionsScreen;
import net.minecraft.client.gui.screen.world.SelectWorldScreen;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;
import uz.dragonworld.client.DragonWorldClient;

public class DWTitleScreen extends Screen {
    private static final Identifier BG = Compat.id("textures/gui/title_bg.png");
    private static final Identifier LOGO = Compat.id("textures/gui/logo.png");
    private static final float BG_RATIO = 1.7778f;

    public DWTitleScreen() {
        super(Text.literal("DragonWorld"));
    }

    @Override
    protected void init() {
        int x = width / 2 - 100;
        int y = height / 2 - 30;
        addDrawableChild(new DWButton(x, y, 200, 28, "DragonWorld'ga kirish", true, this::joinServer));
        addDrawableChild(new DWButton(x, y + 34, 98, 20, "Singleplayer", false,
                () -> client.setScreen(new SelectWorldScreen(this))));
        addDrawableChild(new DWButton(x + 102, y + 34, 98, 20, "Multiplayer", false,
                () -> client.setScreen(new MultiplayerScreen(this))));
        addDrawableChild(new DWButton(x, y + 58, 98, 20, "Sozlamalar", false,
                () -> client.setScreen(new OptionsScreen(this, client.options))));
        addDrawableChild(new DWButton(x + 102, y + 58, 98, 20, "Chiqish", false, client::scheduleStop));
        addDrawableChild(new DWButton(width - 106, 6, 100, 20, "Mod sozlamalari", false,
                () -> client.setScreen(new ModMenuScreen())));
    }

    private void joinServer() {
        Compat.connect(this, client, DragonWorldClient.MAIN_SERVER_IP);
    }

    @Override
    public void renderBackground(DrawContext ctx, int mouseX, int mouseY, float delta) {
        int w = Math.max(width, Math.round(height * BG_RATIO));
        int h = Math.max(height, Math.round(width / BG_RATIO));
        Compat.image(ctx, BG, (width - w) / 2, (height - h) / 2, w, h);
        ctx.fillGradient(0, 0, width, height, 0x6006050C, 0xC0140A26);
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        int size = Math.max(32, Math.min(64, height / 2 - 70));
        int top = height / 2 - 52 - size;
        Compat.image(ctx, LOGO, width / 2 - size / 2, top, size, size);
        ctx.drawCenteredTextWithShadow(textRenderer, "§d§lDRAGON§5§lWORLD", width / 2, height / 2 - 46, 0xFFFFFFFF);
        ctx.drawTextWithShadow(textRenderer, client.getSession().getUsername(), 8, 12, 0xFFC4B5FD);
    }

    @Override
    public boolean shouldCloseOnEsc() {
        return false;
    }
}

package uz.dragonworld.client.ui;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.multiplayer.MultiplayerScreen;
import net.minecraft.client.gui.screen.option.OptionsScreen;
import net.minecraft.client.gui.screen.world.SelectWorldScreen;
import net.minecraft.text.Text;
import uz.dragonworld.client.DragonWorldClient;

public class DWTitleScreen extends Screen {
    private final long openedAt = System.currentTimeMillis();

    public DWTitleScreen() {
        super(Text.literal("DragonWorld"));
    }

    @Override
    protected void init() {
        int x = width / 2 - 110;
        int y = height / 2 - 30;
        add(new DWButton(x, y, 220, 30, "DragonWorld'ga kirish", true,
                () -> Compat.connect(this, client, DragonWorldClient.MAIN_SERVER_IP)), 0);
        add(new DWButton(x, y + 38, 107, 22, "Yakka o'yin", false,
                () -> client.setScreen(new SelectWorldScreen(this))), 80);
        add(new DWButton(x + 113, y + 38, 107, 22, "Ko'p o'yinchi", false,
                () -> client.setScreen(new MultiplayerScreen(this))), 120);
        add(new DWButton(x, y + 65, 107, 22, "Sozlamalar", false,
                () -> client.setScreen(new OptionsScreen(this, client.options))), 180);
        add(new DWButton(x + 113, y + 65, 107, 22, "Chiqish", false, client::scheduleStop), 220);
        add(new DWButton(width - 110, 8, 102, 20, "Mod sozlamalari", false,
                () -> client.setScreen(new ModMenuScreen())), 260);
    }

    private void add(DWButton button, int delay) {
        addDrawableChild(button.appear(openedAt + delay));
    }

    @Override
    public void renderBackground(DrawContext ctx, int mouseX, int mouseY, float delta) {
        DWStyle.background(ctx, width, height);
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        int size = Math.max(32, Math.min(64, height / 2 - 70));
        int bob = (int) Math.round(Math.sin(System.currentTimeMillis() / 600.0) * 3);
        Compat.image(ctx, Compat.id("textures/gui/logo.png"),
                width / 2 - size / 2, height / 2 - 52 - size + bob, size, size);
        ctx.drawCenteredTextWithShadow(textRenderer, "§d§lDRAGON§5§lWORLD", width / 2, height / 2 - 46, 0xFFFFFFFF);
        ctx.drawTextWithShadow(textRenderer, client.getSession().getUsername(), 8, 12, 0xFFC4B5FD);
    }

    @Override
    public boolean shouldCloseOnEsc() {
        return false;
    }
}

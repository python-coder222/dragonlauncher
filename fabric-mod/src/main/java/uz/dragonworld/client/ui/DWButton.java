package uz.dragonworld.client.ui;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.narration.NarrationMessageBuilder;
import net.minecraft.client.gui.widget.PressableWidget;
import net.minecraft.text.Text;

public class DWButton extends PressableWidget {
    private final Runnable action;
    private final boolean primary;

    public DWButton(int x, int y, int w, int h, String label, boolean primary, Runnable action) {
        super(x, y, w, h, Text.literal(label));
        this.action = action;
        this.primary = primary;
    }

    @Override
    public void onPress() {
        action.run();
    }

    @Override
    protected void renderWidget(DrawContext ctx, int mouseX, int mouseY, float delta) {
        boolean hot = isSelected();
        int fill = primary ? (hot ? 0xF09F75FF : 0xE07C3AED) : (hot ? 0xC04C3575 : 0x900E0B1D);
        ctx.fill(getX(), getY(), getX() + width, getY() + height, fill);
        ctx.drawBorder(getX(), getY(), width, height, hot ? 0xFFE879F9 : 0x66A78BFA);
        ctx.drawCenteredTextWithShadow(MinecraftClient.getInstance().textRenderer, getMessage(),
                getX() + width / 2, getY() + (height - 8) / 2, 0xFFFFFFFF);
    }

    @Override
    protected void appendClickableNarrations(NarrationMessageBuilder builder) {
        appendDefaultNarrations(builder);
    }
}

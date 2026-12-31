package uz.dragonworld.client.ui;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.narration.NarrationMessageBuilder;
import net.minecraft.client.gui.widget.PressableWidget;
import net.minecraft.text.Text;

public class DWButton extends PressableWidget {
    private final Runnable action;
    private final boolean primary;
    private final DWStyle.Hover hover = new DWStyle.Hover();
    private long appearAt;

    public DWButton(int x, int y, int w, int h, String label, boolean primary, Runnable action) {
        super(x, y, w, h, Text.literal(label));
        this.action = action;
        this.primary = primary;
    }

    /** Pastdan sirpanib chiqish animatsiyasi. */
    public DWButton appear(long at) {
        this.appearAt = at;
        return this;
    }

    @Override
    public void onPress() {
        action.run();
    }

    @Override
    protected void renderWidget(DrawContext ctx, int mouseX, int mouseY, float delta) {
        float p = Math.max(0f, Math.min(1f, (System.currentTimeMillis() - appearAt) / 350f));
        if (p <= 0f) return;
        int slide = Math.round((1 - p) * (1 - p) * 24);
        DWStyle.button(ctx, getX(), getY() + slide, width, height, getMessage(),
                hover.update(isSelected()), primary, active);
    }

    @Override
    protected void appendClickableNarrations(NarrationMessageBuilder builder) {
        appendDefaultNarrations(builder);
    }
}

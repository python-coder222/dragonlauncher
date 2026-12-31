package uz.dragonworld.client.mixin;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.widget.ClickableWidget;
import net.minecraft.client.gui.widget.SliderWidget;
import net.minecraft.text.Text;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import uz.dragonworld.client.ui.DWStyle;

@Mixin(SliderWidget.class)
public abstract class SliderWidgetMixin extends ClickableWidget {
    @Shadow protected double value;

    private SliderWidgetMixin(int x, int y, int w, int h, Text message) {
        super(x, y, w, h, message);
    }

    @Inject(method = "renderWidget", at = @At("HEAD"), cancellable = true)
    private void dragonworld$render(DrawContext ctx, int mouseX, int mouseY, float delta, CallbackInfo ci) {
        int x = getX(), y = getY();
        DWStyle.rounded(ctx, x, y, width, height, isSelected() ? 0xFFE879F9 : 0xFF4C3B7A);
        DWStyle.rounded(ctx, x + 1, y + 1, width - 2, height - 2, 0xF0140F26);
        DWStyle.rounded(ctx, x + 1 + (int) (value * (width - 10)), y + 1, 8, height - 2, 0xFF8B5CF6);
        ctx.drawCenteredTextWithShadow(MinecraftClient.getInstance().textRenderer, getMessage(),
                x + width / 2, y + (height - 8) / 2, 0xFFFFFFFF);
        ci.cancel();
    }
}

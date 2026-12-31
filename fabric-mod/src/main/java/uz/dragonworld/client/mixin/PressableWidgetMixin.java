package uz.dragonworld.client.mixin;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.widget.ClickableWidget;
import net.minecraft.client.gui.widget.PressableWidget;
import net.minecraft.text.Text;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import uz.dragonworld.client.ui.DWStyle;

/** Minecraft'ning barcha oddiy tugmalari. */
@Mixin(PressableWidget.class)
public abstract class PressableWidgetMixin extends ClickableWidget {
    @Unique
    private final DWStyle.Hover dragonworld$hover = new DWStyle.Hover();

    private PressableWidgetMixin(int x, int y, int w, int h, Text message) {
        super(x, y, w, h, message);
    }

    @Inject(method = "renderWidget", at = @At("HEAD"), cancellable = true)
    private void dragonworld$render(DrawContext ctx, int mouseX, int mouseY, float delta, CallbackInfo ci) {
        DWStyle.button(ctx, getX(), getY(), width, height, getMessage(),
                dragonworld$hover.update(active && isSelected()), false, active);
        ci.cancel();
    }
}

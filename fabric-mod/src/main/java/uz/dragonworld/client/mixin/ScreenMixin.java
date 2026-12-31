package uz.dragonworld.client.mixin;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import uz.dragonworld.client.ui.DWStyle;

/** O'yindan tashqaridagi barcha menyular foni. */
@Mixin(Screen.class)
public abstract class ScreenMixin {
    @Shadow protected MinecraftClient client;
    @Shadow public int width;
    @Shadow public int height;

    @Inject(method = "renderBackground", at = @At("HEAD"), cancellable = true)
    private void dragonworld$background(DrawContext ctx, int mouseX, int mouseY, float delta, CallbackInfo ci) {
        if (client != null && client.world == null) {
            DWStyle.background(ctx, width, height);
            ci.cancel();
        }
    }
}

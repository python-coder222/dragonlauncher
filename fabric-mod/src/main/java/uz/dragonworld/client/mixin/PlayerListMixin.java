package uz.dragonworld.client.mixin;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.hud.PlayerListHud;
import net.minecraft.client.network.PlayerListEntry;
import net.minecraft.text.Text;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import uz.dragonworld.client.DragonUsers;

@Mixin(PlayerListHud.class)
public abstract class PlayerListMixin {
    @Inject(method = "getPlayerName", at = @At("RETURN"), cancellable = true)
    private void dragonworld$icon(PlayerListEntry entry, CallbackInfoReturnable<Text> cir) {
        String name = entry.getProfile().getName();
        boolean self = name.equals(MinecraftClient.getInstance().getSession().getUsername());
        cir.setReturnValue(DragonUsers.decorate(name, cir.getReturnValue(), self));
    }
}

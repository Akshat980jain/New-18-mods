package com.yourname.villagerrelations.mixin.client;

import com.yourname.villagerrelations.config.VRConfig;
import com.yourname.villagerrelations.data.RelationshipComponent;
import com.yourname.villagerrelations.data.RelationshipState;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.render.entity.VillagerEntityRenderer;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.text.MutableText;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Appends relationship status icon alongside existing gender mod symbols without replacing them (Sec. 5.1 & 5.2).
 */
@Mixin(VillagerEntityRenderer.class)
public abstract class VillagerEntityRendererMixin {
    @Inject(method = "getText", at = @At("RETURN"), cancellable = true, require = 0)
    private void vr$appendStatusIcon(VillagerEntity villager, CallbackInfoReturnable<Text> cir) {
        VRConfig.ClientConfig cfg = VRConfig.get().client;
        if (!cfg.showRelationshipIcons) {
            return;
        }
        int ordinal = villager.getDataTracker().get(RelationshipComponent.RELATIONSHIP_STATE);
        RelationshipState state = RelationshipState.fromOrdinal(ordinal);
        if (state == RelationshipState.SINGLE && !cfg.showAffectionTooltip) {
            return;
        }

        Text base = cir.getReturnValue();
        MutableText out = base != null ? base.copy() : Text.empty();
        if (state != RelationshipState.SINGLE) {
            out.append(Text.literal(" " + state.getGlyph()).styled(s -> s.withColor(state.getColorHex())));
        }

        // Optional power-user tooltip while sneaking (Sec. 5.2)
        MinecraftClient client = MinecraftClient.getInstance();
        if (cfg.showAffectionTooltip && client.player != null && client.player.isSneaking()) {
            int aff = villager.getDataTracker().get(RelationshipComponent.AFFECTION_LEVEL);
            out.append(Text.literal(" [" + aff + "%]").formatted(Formatting.GRAY));
        }

        cir.setReturnValue(out);
    }

    @Unique
    private static String vr$statusLabel(RelationshipState state) {
        return state.getLabel();
    }
}

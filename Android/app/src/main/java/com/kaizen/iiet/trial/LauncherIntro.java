package com.kaizen.iiet.trial;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.util.AttributeSet;
import android.view.View;
import android.view.animation.LinearInterpolator;

public final class LauncherIntro extends View {
    private static final float[] START_X = {-128, 118, 124, -112};
    private static final float[] START_Y = {-63, -72, 61, 54};
    private static final float[] END_X = {-10, 15, 11, 22};
    private static final float[] END_Y = {0, -10, 14, -20};
    private static final float[] TURN = {-85, 100, 85, -108};
    private static final float[] DELAY = {.015f, .055f, .095f, .125f};
    private final Drawable[] tools;
    private final Drawable mark;
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private ValueAnimator animator;
    private float time;

    public LauncherIntro(Context context, AttributeSet attrs) {
        super(context, attrs);
        tools = new Drawable[]{
                context.getDrawable(R.drawable.intro_wrench), context.getDrawable(R.drawable.intro_driver),
                context.getDrawable(R.drawable.intro_hammer), context.getDrawable(R.drawable.intro_nut),
        };
        mark = context.getDrawable(R.drawable.kaizen_campus_icon);
        for (Drawable tool : tools) tool.setBounds(-12, -12, 12, 12);
        mark.setBounds(-50, -50, 50, 50);
    }

    static boolean motionEnabled() {
        return Build.VERSION.SDK_INT < 26 || ValueAnimator.areAnimatorsEnabled();
    }

    void start(Runnable onFinished) {
        stop();
        time = 0;
        animator = ValueAnimator.ofFloat(0, 1);
        animator.setDuration(1250);
        animator.setInterpolator(new LinearInterpolator());
        animator.addUpdateListener(value -> {
            time = (Float) value.getAnimatedValue();
            invalidate();
        });
        animator.addListener(new AnimatorListenerAdapter() {
            @Override
            public void onAnimationEnd(Animator animation) {
                onFinished.run();
            }
        });
        animator.start();
    }

    void stop() {
        if (animator == null) return;
        animator.removeAllListeners();
        animator.removeAllUpdateListeners();
        animator.cancel();
        animator = null;
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float scale = Math.min(getWidth() / 290f, getHeight() / 180f);
        canvas.save();
        canvas.translate(getWidth() / 2f, getHeight() / 2f);
        canvas.scale(scale, scale);

        float reveal = clamp((time - .49f) / .26f);
        if (reveal > 0) {
            canvas.save();
            float size = .8f + ease(reveal) * .2f;
            canvas.scale(size, size);
            mark.setAlpha(Math.round(reveal * 255));
            mark.draw(canvas);
            canvas.restore();
        }

        for (int i = 0; i < tools.length; i++) {
            float progress = (time - DELAY[i]) / .64f;
            if (progress <= 0 || progress >= 1) continue;
            float move = ease(progress);
            float alpha = clamp(progress * 7) * clamp((1 - progress) * 5);
            float x = START_X[i] + (END_X[i] - START_X[i]) * move;
            float y = START_Y[i] + (END_Y[i] - START_Y[i]) * move;
            y += (float) Math.sin(Math.PI * progress) * (i < 2 ? -12 : 12);
            canvas.save();
            canvas.translate(x, y);
            canvas.rotate(TURN[i] * (1 - move));
            float toolScale = .42f + alpha * .58f;
            canvas.scale(toolScale, toolScale);
            paint.setColor(0xff1d4d3b);
            paint.setAlpha(Math.round(alpha * 230));
            canvas.drawRoundRect(-18, -18, 18, 18, 10, 10, paint);
            tools[i].setAlpha(Math.round(alpha * 255));
            tools[i].draw(canvas);
            canvas.restore();
        }
        canvas.restore();
    }

    private float clamp(float value) {
        return Math.max(0, Math.min(1, value));
    }

    private float ease(float value) {
        return 1 - (1 - value) * (1 - value) * (1 - value);
    }
}

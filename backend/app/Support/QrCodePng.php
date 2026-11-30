<?php

namespace App\Support;

use BaconQrCode\Common\ErrorCorrectionLevel;
use BaconQrCode\Encoder\Encoder;
use SimpleSoftwareIO\QrCode\Facades\QrCode;
use Throwable;

class QrCodePng
{
    public static function base64(string $url): string
    {
        if (class_exists(\Imagick::class)) {
            try {
                $png = (string) QrCode::format('png')->size(160)->margin(1)->generate($url);

                return str_starts_with($png, 'iVBOR') ? $png : base64_encode($png);
            } catch (Throwable $e) {
                return self::conGd($url);
            }
        }

        return self::conGd($url);
    }

    private static function conGd(string $url): string
    {
        $matriz = Encoder::encode($url, ErrorCorrectionLevel::M())->getMatrix();
        $escala = 5;
        $margen = 2;
        $lado = ($matriz->getWidth() + ($margen * 2)) * $escala;
        $imagen = imagecreatetruecolor($lado, $lado);

        if ($imagen === false) {
            return '';
        }

        $blanco = imagecolorallocate($imagen, 255, 255, 255);
        $negro = imagecolorallocate($imagen, 0, 0, 0);
        imagefill($imagen, 0, 0, $blanco);

        for ($y = 0; $y < $matriz->getHeight(); $y++) {
            for ($x = 0; $x < $matriz->getWidth(); $x++) {
                if ($matriz->get($x, $y) === 1) {
                    imagefilledrectangle(
                        $imagen,
                        ($x + $margen) * $escala,
                        ($y + $margen) * $escala,
                        ($x + $margen + 1) * $escala - 1,
                        ($y + $margen + 1) * $escala - 1,
                        $negro
                    );
                }
            }
        }

        ob_start();
        imagepng($imagen);
        $png = (string) ob_get_clean();
        imagedestroy($imagen);

        return base64_encode($png);
    }
}
